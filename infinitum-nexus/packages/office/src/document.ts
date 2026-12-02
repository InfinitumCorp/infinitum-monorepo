/**
 * Cumulus://Headquarters unified document model. One factory and serialization surface over the
 * three suite apps — Cumulus://Dox (rich text), Cumulus://Spreads (workbook) and
 * Cumulus://Podium (deck) — matching how the Cumulus suite stores docs (kind + name + data).
 */
import { colName, parseRef } from "./formula.ts";
import { htmlToMarkdown } from "./doc.ts";
import { Grid } from "./model.ts";
import { Workbook } from "./workbook.ts";
import { Deck } from "./podium.ts";

export type DocKind = "dox" | "spreads" | "podium";

export interface DoxDoc { kind: "dox"; name: string; html: string; }
export interface SpreadsDoc { kind: "spreads"; name: string; workbook: Workbook; }
export interface PodiumDoc { kind: "podium"; name: string; deck: Deck; }
export type HqDoc = DoxDoc | SpreadsDoc | PodiumDoc;

/** Serialized form the suite stores as `<name>.<kind>.json`. */
export interface StoredDoc {
  kind: DocKind;
  name: string;
  data: unknown;
}

export const DOC_KINDS: Record<DocKind, { app: string; noun: string; ext: string }> = {
  dox: { app: "Cumulus://Dox", noun: "document", ext: "dox" },
  spreads: { app: "Cumulus://Spreads", noun: "spreadsheet", ext: "spreads" },
  podium: { app: "Cumulus://Podium", noun: "presentation", ext: "podium" },
};

/** Creates a blank document of the given kind. */
export function createDocument(kind: DocKind, name: string): HqDoc {
  switch (kind) {
    case "dox": return { kind, name, html: "" };
    case "spreads": return { kind, name, workbook: new Workbook([new Grid("Sheet1")]) };
    case "podium": return { kind, name, deck: new Deck(name) };
    default: throw new Error(`Unknown document kind: ${kind as string}`);
  }
}

export function toJSON(doc: HqDoc): StoredDoc {
  switch (doc.kind) {
    case "dox": return { kind: "dox", name: doc.name, data: { html: doc.html } };
    case "spreads": return { kind: "spreads", name: doc.name, data: doc.workbook.toJSON() };
    case "podium": return { kind: "podium", name: doc.name, data: doc.deck.toJSON() };
  }
}

export function fromJSON(stored: StoredDoc): HqDoc {
  const data = (stored.data ?? {}) as Record<string, unknown>;
  switch (stored.kind) {
    case "dox": return { kind: "dox", name: stored.name, html: typeof data.html === "string" ? data.html : "" };
    case "spreads": return { kind: "spreads", name: stored.name, workbook: Workbook.fromJSON(data as { sheets: { name: string; cells: Record<string, string> }[] }) };
    case "podium": return { kind: "podium", name: stored.name, deck: Deck.fromJSON(data as { title?: string; slides?: never[] }) };
    default: throw new Error(`Unknown document kind: ${stored.kind as string}`);
  }
}

/** The suite filename for a document, e.g. "Budget.spreads.json". */
export function fileName(doc: HqDoc): string {
  return `${doc.name}.${DOC_KINDS[doc.kind].ext}.json`;
}

/** Renders a single Grid's used range as a Markdown table (evaluated values). */
function sheetToMarkdown(g: Grid): string {
  let maxCol = -1, maxRow = -1;
  for (const ref of g.refs()) {
    const p = parseRef(ref);
    if (!p) continue;
    if (p.col > maxCol) maxCol = p.col;
    if (p.row > maxRow) maxRow = p.row;
  }
  if (maxCol < 0) return "_(empty sheet)_";
  const header = [];
  for (let c = 0; c <= maxCol; c++) header.push(colName(c));
  const lines = [`| ${header.join(" | ")} |`, `| ${header.map(() => "---").join(" | ")} |`];
  for (let r = 0; r <= maxRow; r++) {
    const cells = [];
    for (let c = 0; c <= maxCol; c++) cells.push(g.display(colName(c) + (r + 1)).replace(/\|/g, "\\|"));
    lines.push(`| ${cells.join(" | ")} |`);
  }
  return lines.join("\n");
}

/** Exports any document to Markdown. */
export function toMarkdown(doc: HqDoc): string {
  switch (doc.kind) {
    case "dox": return `# ${doc.name}\n\n${htmlToMarkdown(doc.html)}`.trim() + "\n";
    case "podium": return doc.deck.toMarkdown();
    case "spreads": {
      const parts = [`# ${doc.name}`];
      for (const name of doc.workbook.names()) parts.push(`\n## ${name}\n\n${sheetToMarkdown(doc.workbook.sheet(name))}`);
      return parts.join("\n").trim() + "\n";
    }
  }
}
