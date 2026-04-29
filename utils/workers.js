// Worker registration bootstrap.
// Imported once from server.js at boot. Each worker is registered here so
// the dispatch table matches the enqueue call sites.
//
// In inline mode (no Redis / no BullMQ), `registerWorker` just stores the
// handler so `enqueue()` can find it for in-process execution. In BullMQ
// mode, a real Worker is spun up and consumes the queue.

const { registerWorker } = require("./queue");
const { logger } = require("./log");

// ---- email worker --------------------------------------------------------
// Lazy-require sendEmail so importing utils/workers doesn't pull the whole
// email/handlebars stack into modules that don't need it.
registerWorker("email.send", async (data) => {
  const { sendEmail } = require("../services/email");
  try {
    await sendEmail(data);
    logger.info(
      { to: data?.email, template: data?.template },
      "email: sent"
    );
  } catch (err) {
    logger.error(
      {
        to: data?.email,
        template: data?.template,
        err: err.message || String(err),
      },
      "email: send failed"
    );
    throw err; // let BullMQ retry
  }
});

// ---- AI translation worker ----------------------------------------------
// Heavy: pulls XLIFF from Smartcat, calls the LLM (with TM lookup/persist),
// uploads the translated XLIFF back. Imports from services/ai-translation
// directly so we don't pull the projects router into the worker process.
registerWorker("translate.ai", async (data) => {
  const { runProjectAITranslation } = require("../services/ai-translation");
  return runProjectAITranslation(data);
});

module.exports = {};
