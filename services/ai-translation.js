// AI translation service.
//
// All the LLM-driven translation logic that used to live inside
// routes/api/projects.js. Pure orchestration — no Express coupling, so
// the BullMQ worker can call it the same way the route handler does.
//
// Public API:
//   getLLMClient(companyId?)
//   translateSourceArray(sources, srcLang, tgtLang, { company })
//   translateXLIFFwithAI(docId, srcLang, tgtLang, { company })
//   runProjectAITranslation({ projectId, company })

const OpenAI = require("openai");
const axios = require("axios");

const Project = require("../models/Project");
const Task = require("../models/Task");
const Company = require("../models/Company");

const { logger } = require("../utils/log");
const { maskAll, restoreAll } = require("../utils/placeholders");
const { recordLLM } = require("../utils/metrics");
const {
  extractSourceTexts,
  createTranslatedXliff,
  extractLanguageCodes,
} = require("../utils/xliff-parser");
const { lookupTM, persistTM } = require("./translation-memory");
const { emitProjectProgress } = require("../socket");

// Resolve LLM provider/model. Per-tenant Company.settings overrides
// the global env defaults, which themselves fall through to a hardcoded
// default. Async because Company.settings may need a Mongo lookup.
async function getLLMClient(companyId) {
  let tenantProvider, tenantModel;
  if (companyId) {
    try {
      const c = await Company.findById(companyId, {
        "settings.llmProvider": 1,
        "settings.llmModel": 1,
      }).lean();
      tenantProvider = c?.settings?.llmProvider;
      tenantModel = c?.settings?.llmModel;
    } catch (err) {
      logger.warn(
        { err: err.message, companyId: String(companyId) },
        "getLLMClient: tenant lookup failed; falling back to env"
      );
    }
  }
  const provider = (
    tenantProvider ||
    process.env.LLM_PROVIDER ||
    "openai"
  ).toLowerCase();

  if (provider === "gemini") {
    return {
      client: new OpenAI({
        apiKey: process.env.GEMINI_API_KEY,
        baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/",
      }),
      model: tenantModel || process.env.LLM_MODEL || "gemini-2.5-flash",
      name: "Gemini",
    };
  }
  return {
    client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }),
    model: tenantModel || process.env.LLM_MODEL || "gpt-4o-mini",
    name: "OpenAI",
  };
}

async function translateSourceArray(
  sourceArray,
  sourceLanguage,
  targetLanguage,
  opts = {}
) {
  const { company } = opts;
  const total = sourceArray.length;
  const { client, model, name } = await getLLMClient(company);

  // 1) Translation Memory lookup. Skipped silently if no company is given.
  const { hits, misses } = await lookupTM(
    company,
    sourceLanguage,
    targetLanguage,
    sourceArray
  );
  const tmHitCount = Object.keys(hits).length;

  // Result buffer pre-filled with TM hits.
  const result = new Array(total);
  for (const [k, v] of Object.entries(hits)) result[Number(k)] = v;

  // Short-circuit: every segment was a TM hit, nothing to send to the LLM.
  if (misses.length === 0) {
    logger.info(
      { tmHits: tmHitCount, total, llmCalls: 0 },
      "translate: all segments served from TM"
    );
    return result;
  }

  // 2) Mask placeholders on the misses only and call the LLM.
  const missSources = misses.map((m) => m.source);
  const { masked, tokenLists } = maskAll(missSources);

  logger.info(
    {
      provider: name,
      model,
      sourceLanguage,
      targetLanguage,
      tmHits: tmHitCount,
      llmSegments: misses.length,
      total,
    },
    "translate: dispatching LLM call"
  );

  const translationRequest = {
    model,
    messages: [
      {
        role: "system",
        content: `Translate the following texts from ${sourceLanguage} to ${targetLanguage}.
IMPORTANT: Some texts contain placeholder tokens of the form __PH_<N>__ (for example __PH_0__, __PH_1__).
These tokens represent formatting tags or variables. They MUST be preserved in the translation EXACTLY:
  - Same number of tokens, same indices.
  - Do NOT translate them, modify them, split them, add spaces inside them, or change their case.
  - Reposition them only if the target language requires it for grammatical reasons.
Return only a JSON array containing the translations in the same order as the input array:`,
      },
      {
        role: "user",
        content: JSON.stringify(masked),
      },
    ],
  };

  const llmStart = process.hrtime.bigint();
  let response;
  try {
    response = await client.chat.completions.create(translationRequest);
    recordLLM({
      provider: name,
      model,
      success: true,
      durationSec: Number(process.hrtime.bigint() - llmStart) / 1e9,
    });
  } catch (error) {
    recordLLM({
      provider: name,
      model,
      success: false,
      durationSec: Number(process.hrtime.bigint() - llmStart) / 1e9,
    });
    const detail = error.status
      ? `${name} ${error.status} ${error.code || ""}: ${error.message}`
      : error.message;
    logger.error({ provider: name, err: detail }, "translate: LLM call failed");
    throw new Error(`${name} translation failed: ${detail}`);
  }

  let content = response.choices[0].message.content;
  // Strip markdown code fences if the LLM wrapped the JSON.
  content = content
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```\s*$/, "")
    .trim();

  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch (err) {
    logger.error(
      { provider: name, sample: content.substring(0, 300) },
      "translate: LLM returned non-JSON"
    );
    throw new Error(`${name} translation failed: non-JSON response`);
  }

  if (!Array.isArray(parsed) || parsed.length !== misses.length) {
    throw new Error(
      `${name} returned ${
        Array.isArray(parsed) ? parsed.length : "non-array"
      } items, expected ${misses.length}`
    );
  }

  // 3) Post-translation: restore placeholders. Failures fall back to source.
  const { translations: missTranslated, failures } = restoreAll(
    parsed,
    tokenLists,
    missSources
  );
  if (failures.length > 0) {
    logger.warn(
      {
        provider: name,
        droppedPlaceholders: failures.length,
        outOf: misses.length,
        sampleIndexes: failures.slice(0, 5),
      },
      "translate: LLM dropped placeholders; falling back to source for those segments"
    );
  }

  // 4) Splice LLM results back into the result buffer at original indexes.
  for (let i = 0; i < misses.length; i++) {
    result[misses[i].idx] = missTranslated[i];
  }

  // 5) Persist successful new translations (skip the failed ones — don't
  // poison TM with corrupted segments). Fire-and-forget.
  if (company) {
    const failureSet = new Set(failures);
    const newPairs = [];
    for (let i = 0; i < misses.length; i++) {
      if (failureSet.has(i)) continue;
      newPairs.push({ source: misses[i].source, target: missTranslated[i] });
    }
    persistTM(company, sourceLanguage, targetLanguage, newPairs).catch((err) =>
      logger.warn({ err: err.message }, "translate: TM persist failed")
    );
  }

  return result;
}

async function downloadXliffWithRetry(
  downloadURL,
  auth,
  maxAttempts = 10,
  delayMs = 3000
) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    logger.debug(
      { attempt, maxAttempts, downloadURL },
      "xliff: download attempt"
    );
    await new Promise((r) => setTimeout(r, delayMs));

    try {
      const xliffFile = await axios({
        method: "get",
        url: downloadURL,
        responseType: "arraybuffer",
        auth,
      });

      const content = Buffer.from(xliffFile.data).toString("utf8");

      // Smartcat returns plain text "Exporting..." or similar if not ready
      if (!content.includes("<?xml") && !content.includes("<xliff")) {
        logger.debug(
          { attempt, sample: content.substring(0, 80).trim() },
          "xliff: not ready yet"
        );
        continue;
      }

      logger.info(
        { attempt, sizeChars: content.length },
        "xliff: download succeeded"
      );
      return content;
    } catch (err) {
      logger.warn(
        { attempt, status: err.response?.status, err: err.message },
        "xliff: download attempt failed"
      );
      if (attempt === maxAttempts) throw err;
    }
  }
  throw new Error("XLIFF download timed out after all retry attempts");
}

async function translateXLIFFwithAI(
  docId,
  overrideSourceLang,
  overrideTargetLang,
  opts = {}
) {
  try {
    logger.info(
      {
        docId,
        overrideSourceLang,
        overrideTargetLang,
        company: opts.company ? String(opts.company) : null,
      },
      "ai_xliff: starting"
    );

    // Step 1: Request XLIFF export from Smartcat
    const smartCatExportId = await axios.post(
      `https://smartcat.com/api/integration/v1/document/export?documentIds=${docId}&type=xliff`,
      null,
      {
        auth: {
          username: process.env.SMARTCAT_USERNAME,
          password: process.env.SMARTCAT_PASSWORD,
        },
      }
    );
    logger.info(
      { exportId: smartCatExportId.data.id },
      "ai_xliff: export queued"
    );

    const downloadURL = `https://smartcat.com/api/integration/v1/document/export/${smartCatExportId.data.id}`;
    const auth = {
      username: process.env.SMARTCAT_USERNAME,
      password: process.env.SMARTCAT_PASSWORD,
    };

    // Step 2: Download XLIFF with polling until ready
    const xliffContent = await downloadXliffWithRetry(downloadURL, auth);

    // Step 3: Extract source texts
    const sourceArray = extractSourceTexts(xliffContent);

    // Prefer explicit override (from task.targetLanguage) so we never rely on
    // XLIFF attribute parsing being correct; fall back to XLIFF only if not given.
    let sourceLanguageCode = overrideSourceLang;
    let targetLanguageCode = overrideTargetLang;
    if (!sourceLanguageCode || !targetLanguageCode) {
      const fromXliff = extractLanguageCodes(xliffContent);
      sourceLanguageCode = sourceLanguageCode || fromXliff.source;
      targetLanguageCode = targetLanguageCode || fromXliff.target;
    }

    logger.info(
      {
        docId,
        segments: sourceArray.length,
        sourceLanguageCode,
        targetLanguageCode,
      },
      "ai_xliff: extracted source segments"
    );

    if (sourceArray.length === 0) {
      logger.error({ docId }, "ai_xliff: no source segments — aborting");
      return false;
    }

    // Step 4: Translate via LLM (with TM lookup/persist if a company was passed).
    const translatedArray = await translateSourceArray(
      sourceArray,
      sourceLanguageCode,
      targetLanguageCode,
      { company: opts.company }
    );
    logger.info(
      { docId, translations: translatedArray.length },
      "ai_xliff: LLM returned translations"
    );

    // Step 5: Build translated XLIFF
    const xliffTranslated = createTranslatedXliff(
      xliffContent,
      translatedArray
    );
    logger.debug(
      { docId, sizeChars: xliffTranslated.length },
      "ai_xliff: translated xliff built"
    );

    // Step 6: Upload translated XLIFF back to Smartcat
    const formData = new FormData();
    const blob = new Blob([Buffer.from(xliffTranslated)], {
      type: "application/x-xliff+xml",
    });
    formData.append("files", blob, "translated.xliff");

    const response = await axios.put(
      `https://smartcat.com/api/integration/v1/document/translateWithXliff?documentId=${docId}&confirmTranslation=true`,
      formData,
      { auth }
    );

    logger.info(
      { docId, status: response.status, statusText: response.statusText },
      "ai_xliff: upload response"
    );

    if (response.status === 202 || response.status === 200) {
      return { success: true };
    } else {
      logger.error(
        { docId, status: response.status, body: response.data },
        "ai_xliff: unexpected upload status"
      );
      return { success: false, error: `Upload returned ${response.status}` };
    }
  } catch (error) {
    const msg =
      error.response?.data?.message || error.response?.data || error.message;
    logger.error({ docId, err: msg }, "ai_xliff: translateXLIFFwithAI failed");
    return { success: false, error: String(msg) };
  }
}

// Pure orchestration: drives a project's AI translation end-to-end.
// Caller is responsible for auth + tenancy. Returns { successCount, errors }.
// Used by the /translate_ai HTTP handler AND the BullMQ `translate.ai`
// worker (which lazy-requires this module from utils/workers).
async function runProjectAITranslation({ projectId, company }) {
  const project = await Project.findById(projectId).populate("tasks");
  if (!project) {
    const err = new Error("Project not found");
    err.code = "NOT_FOUND";
    throw err;
  }

  const tasks = await Task.find({ project: project._id }).populate(
    "sourceFiles.file"
  );

  logger.info(
    {
      projectId: String(project._id),
      taskCount: tasks.length,
      smartcatDocs: project.Smartcat_project?.documents?.length ?? 0,
    },
    "translate_ai: starting"
  );

  // Total document slots we'll process across all tasks. Used for the
  // live progress events emitted to clients via socket.io.
  const totalDocs = tasks.reduce(
    (acc, t) => acc + ((t.supported && t.sourceFiles?.length) || 0),
    0
  );
  let processedDocs = 0;

  emitProjectProgress(project._id, "translate_ai:started", {
    totalDocs,
    taskCount: tasks.length,
  });

  const errors = [];
  let successCount = 0;

  await Promise.all(
    tasks.map(async (task) => {
      if (!task.supported) {
        logger.debug(
          { taskId: String(task._id) },
          "translate_ai: skipping unsupported task"
        );
        return;
      }

      const docsFilteredByTargetLanguage =
        project.Smartcat_project?.documents?.filter(
          (doc) => doc?.targetLanguage === task?.targetLanguage?._id
        ) || [];

      let taskAllSuccess = true;

      await Promise.all(
        task.sourceFiles.map(async (sourceFile) => {
          const selectedDoc = docsFilteredByTargetLanguage.find(
            (doc) => doc?.filename === sourceFile?.file?.name
          );

          if (!selectedDoc) {
            taskAllSuccess = false;
            errors.push(`No Smartcat doc for ${sourceFile?.file?.name}`);
            return;
          }

          // Prefer the human-readable language name (e.g. "French") so the
          // LLM can't ambiguate a 2-letter code. Fall back to _id / code.
          const srcLang =
            task?.sourceLanguage?.name ||
            task?.sourceLanguage?._id ||
            task?.sourceLanguage?.code;
          const tgtLang =
            task?.targetLanguage?.name ||
            task?.targetLanguage?._id ||
            task?.targetLanguage?.code;

          const result = await translateXLIFFwithAI(
            selectedDoc.id,
            srcLang,
            tgtLang,
            { company }
          );

          if (result?.success) {
            successCount++;
          } else {
            taskAllSuccess = false;
            errors.push(result?.error || "translateXLIFFwithAI failed");
          }
          processedDocs++;
          emitProjectProgress(project._id, "translate_ai:progress", {
            processed: processedDocs,
            total: totalDocs,
            successCount,
            errorCount: errors.length,
          });
        })
      );

      if (taskAllSuccess && task.sourceFiles.length > 0) {
        await Project.updateOne(
          { _id: project._id },
          {
            AITRAcompleted: new Date().toISOString(),
            status: { name: "Completed", _id: "Completed" },
          }
        );
        await Task.updateOne(
          { _id: task._id },
          { status: { name: "Completed", _id: "Completed" } }
        );
      }
    })
  );

  logger.info(
    {
      projectId: String(project._id),
      successCount,
      errorCount: errors.length,
    },
    "translate_ai: finished"
  );

  emitProjectProgress(project._id, "translate_ai:completed", {
    successCount,
    errorCount: errors.length,
    errors: errors.slice(0, 10),
  });

  return { successCount, errors };
}

module.exports = {
  getLLMClient,
  translateSourceArray,
  translateXLIFFwithAI,
  runProjectAITranslation,
};
