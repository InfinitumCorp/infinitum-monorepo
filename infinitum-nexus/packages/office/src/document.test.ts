import assert from "node:assert/strict";
import { test } from "node:test";
import { createDocument, fileName, fromJSON, toJSON, toMarkdown, type SpreadsDoc, type PodiumDoc } from "./document.ts";

test("createDocument builds each kind blank", () => {
  assert.equal(createDocument("dox", "Notes").kind, "dox");
  assert.equal((createDocument("spreads", "Budget") as SpreadsDoc).workbook.names().length, 1);
  assert.equal((createDocument("podium", "Pitch") as PodiumDoc).deck.title, "Pitch");
});

test("fileName matches the suite convention", () => {
  assert.equal(fileName(createDocument("spreads", "Budget")), "Budget.spreads.json");
  assert.equal(fileName(createDocument("dox", "Memo")), "Memo.dox.json");
});

test("dox round-trip + markdown", () => {
  const doc = { kind: "dox" as const, name: "Memo", html: "<h2>Hi</h2><p>Hello <b>world</b></p>" };
  const back = fromJSON(toJSON(doc));
  assert.equal(back.kind, "dox");
  const md = toMarkdown(back);
  assert.match(md, /# Memo/);
  assert.match(md, /## Hi/);
  assert.match(md, /\*\*world\*\*/);
});

test("spreads round-trip + markdown table", () => {
  const doc = createDocument("spreads", "Budget") as SpreadsDoc;
  doc.workbook.sheet("Sheet1").setCell("A1", "Item");
  doc.workbook.sheet("Sheet1").setCell("B1", "Cost");
  doc.workbook.sheet("Sheet1").setCell("A2", "Widget");
  doc.workbook.sheet("Sheet1").setCell("B2", "=2*3");
  const back = fromJSON(toJSON(doc)) as SpreadsDoc;
  assert.equal(back.workbook.value("Sheet1", "B2"), 6);
  const md = toMarkdown(back);
  assert.match(md, /# Budget/);
  assert.match(md, /## Sheet1/);
  assert.match(md, /\| A \| B \|/);
  assert.match(md, /\| Widget \| 6 \|/);
});

test("podium round-trip + markdown", () => {
  const doc = createDocument("podium", "Pitch") as PodiumDoc;
  doc.deck.addSlide({ title: "Intro", bullets: ["one"] });
  const stored = toJSON(doc);
  const back = fromJSON(stored) as PodiumDoc;
  assert.equal(back.deck.count(), 1);
  assert.match(toMarkdown(back), /## Intro/);
});
