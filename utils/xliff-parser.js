// XLIFF parser

const { XMLParser, XMLBuilder } = require("fast-xml-parser");

/**
 * Extracts source texts from an XLIFF file
 * @param {string} xliffContent - The XLIFF file content as string
 * @returns {object[]} Array of source elements
 */

function extractSourceTexts(xliffContent) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    preserveOrder: true,
    parseTagValue: false,
    trimValues: false,
    textNodeName: "#text",
    isArray: (name) => {
      return [
        "trans-unit",
        "g",
        "source",
        "target",
        "body",
        "file",
        "xliff",
      ].includes(name);
    },
  });

  const sourceTexts = [];
  try {
    const xmlDoc = parser.parse(xliffContent);

    // Access the trans-units based on the structure
    const units = xmlDoc[1]?.xliff[0]?.file[1].body;

    // Format the source elements with {g} and {/g} markers
    for (const unit of units) {
      const transUnit = unit["trans-unit"];
      if (!transUnit || !transUnit.length) {
        console.log("No trans-units found in XLIFF");
        continue;
      }

      const source = transUnit[0].source;
      if (!source) continue;

      let formattedSourceText = "";
      for (let i = 0; i < source.length; i++) {
        const element = source[i];
        if (element["#text"]) {
          formattedSourceText += element["#text"];
        } else if (element.g) {
          // Preserve leading space
          if (
            i > 0 &&
            source[i - 1]["#text"] &&
            source[i - 1]["#text"].endsWith(" ")
          ) {
            formattedSourceText += " ";
          }
          formattedSourceText += `{g}${element.g[0]["#text"]}{/g}`;
          // Preserve trailing space
          if (
            i < source.length - 1 &&
            source[i + 1]["#text"] &&
            source[i + 1]["#text"].startsWith(" ")
          ) {
            formattedSourceText += " ";
          }
        }
      }

      sourceTexts.push(formattedSourceText);
    }
  } catch (error) {
    console.error("Error extracting source texts:", error);
  }

  return sourceTexts;
}

/**
 * Creates a new XLIFF file with translations inserted
 * @param {string} originalXliff - The original XLIFF file content
 * @param {string[]} translations - Array of translated texts
 * @returns {string} New XLIFF content with translations inserted
 */

function createTranslatedXliff(originalXliff, translations) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    preserveOrder: true,
    parseTagValue: false,
    trimValues: false,
    textNodeName: "#text",
    isArray: (name) => {
      return [
        "trans-unit",
        "g",
        "source",
        "target",
        "body",
        "file",
        "xliff",
      ].includes(name);
    },
  });

  try {
    const xmlDoc = parser.parse(originalXliff);
    const xliffElement = xmlDoc[1]?.xliff[0];

    if (!xliffElement?.file?.[1]?.body) {
      console.error("Invalid XLIFF structure");
      return originalXliff;
    }

    const transUnits = xliffElement?.file[1]?.body;

    // Insert translations while preserving structure
    transUnits.forEach((unit, index) => {
      if (index >= translations.length) return;

      const transUnit = unit["trans-unit"];
      if (!transUnit?.[0]?.source) return;

      // Preserve the source tags exactly as they are
      const sourceContent = transUnit[0].source;

      // Ensure translatedText is a string
      const translatedText =
        typeof translations[index] === "string" ? translations[index] : "";

      const gTagMatches = translatedText.match(/{g}(.*?){\/g}/g);

      let targetContent = [];
      let lastIndex = 0;
      let gTagIndex = 0;

      if (gTagMatches) {
        for (const match of gTagMatches) {
          const startIndex = translatedText.indexOf(match, lastIndex);

          // Add text before the g tag if any, preserving whitespace
          if (startIndex > lastIndex) {
            const textBefore = translatedText.substring(lastIndex, startIndex);
            targetContent.push({ "#text": textBefore });
          }

          // Add the g tag content with preserved properties from source
          const content = match.replace(/{g}(.*?){\/g}/, "$1");
          const sourceGTag = sourceContent.filter((el) => el.g)[gTagIndex++];
          if (!sourceGTag) continue;

          const gTagNode = {
            g: [{ "#text": content, ":@": sourceGTag.g[0][":@"] }],
            ":@": sourceGTag[":@"],
          };

          targetContent.push(gTagNode);
          lastIndex = startIndex + match.length;

          // Preserve whitespace after g tag
          if (
            lastIndex < translatedText.length &&
            translatedText[lastIndex] === " "
          ) {
            targetContent.push({ "#text": " " });
            lastIndex += 1;
          }
        }

        // Add remaining text after last g tag if any, preserving whitespace
        if (lastIndex < translatedText.length) {
          const remainingText = translatedText.substring(lastIndex);
          targetContent.push({ "#text": remainingText });
        }
      } else {
        // No g tags, just add the text
        targetContent.push({ "#text": translatedText });
      }

      // Get existing target attributes if they exist
      const existingTarget = unit["trans-unit"].find((el) => el.target);
      const targetAttributes = existingTarget?.[":@"] || {};

      // Create the target node with the content and preserve original attributes
      const targetNode = {
        target: targetContent,
        ":@": targetAttributes,
      };

      // Preserve the original source content
      transUnit[0].source = sourceContent;

      const targetIndex = unit["trans-unit"].findIndex((el) => el.target);
      if (targetIndex !== -1) {
        unit["trans-unit"][targetIndex] = targetNode;
      } else {
        unit["trans-unit"].push(targetNode);
      }
    });

    // Convert back to XML
    const builder = new XMLBuilder({
      ignoreAttributes: false,
      attributeNamePrefix: "@_",
      format: false, // Disable formatting to prevent new lines
      preserveOrder: true,
      processEntities: false, // Prevent converting <g> tags to HTML entities
    });

    return builder.build(xmlDoc);
  } catch (error) {
    console.error("Error creating translated XLIFF:", error);
    return originalXliff;
  }
}

/**
 * Extracts source and target language codes from an XLIFF file
 * @param {string} xliffContent - The XLIFF file content as string
 * @returns {{ source: string, target: string }} Language codes
 */
function extractLanguageCodes(xliffContent) {
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: "@_",
    preserveOrder: true,
    parseTagValue: false,
    trimValues: false,
    textNodeName: "#text",
    isArray: (name) => ["xliff", "file"].includes(name),
  });

  try {
    const xmlDoc = parser.parse(xliffContent);
    // With preserveOrder, xmlDoc[1].xliff[0] is the <file> wrapper:
    //   { file: [<children>], ':@': { '@_source-language': ..., '@_target-language': ... } }
    // The attributes live at that wrapper's ':@', NOT inside .file[0].
    const fileAttrs = xmlDoc[1]?.xliff?.[0]?.[":@"] || {};
    const source = fileAttrs["@_source-language"];
    const target = fileAttrs["@_target-language"];
    if (!source || !target) {
      console.error(
        "[xliffParser] Missing language attrs on <file>. Got:",
        fileAttrs
      );
      throw new Error("Could not read source/target language from XLIFF");
    }
    return { source, target };
  } catch (error) {
    console.error("Error extracting language codes:", error.message);
    throw error;
  }
}

module.exports = {
  extractSourceTexts,
  createTranslatedXliff,
  extractLanguageCodes,
};
