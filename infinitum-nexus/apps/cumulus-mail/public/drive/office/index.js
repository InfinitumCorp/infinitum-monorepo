/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/** Cumulus://Headquarters office engine — shared by Dox, Spreads and Podium. */
export * from "./values.js";
export { FUNCS, RANGE_FUNCS, FUNCTION_NAMES } from "./functions.js";
export {
  colName, colIndex, parseRef, refName,
  rawOf, literal, workbook, display, shiftFormula, toCSV, fromCSV,
             
} from "./formula.js";
export { htmlToText, htmlToMarkdown, wordCount, charCount, readingTimeMinutes, outline,              } from "./doc.js";
export { Grid, mapRefs } from "./model.js";
export { Workbook, needsQuote, sheetToken, renameSheetRefs } from "./workbook.js";
export { Deck,                              } from "./podium.js";
export {
  createDocument, fileName, DOC_KINDS,
  toJSON as documentToJSON, fromJSON as documentFromJSON, toMarkdown as documentToMarkdown,
                                                                                         
} from "./document.js";
