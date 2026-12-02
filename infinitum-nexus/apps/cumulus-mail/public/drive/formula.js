/*
 * Cumulus://Spreads formula engine.
 *
 * This module is now a thin re-export of the canonical engine in @infinitum/office
 * (packages/office), compiled to browser ES modules under ./office/ by
 * packages/office/scripts/build-browser.mjs. One source of truth for spreadsheet logic,
 * shared by the server and every client.
 *
 * The previous standalone implementation is preserved as ./formula.legacy.js.
 */
export * from "./office/formula.js";
