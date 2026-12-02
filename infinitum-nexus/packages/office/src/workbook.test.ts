import assert from "node:assert/strict";
import { test } from "node:test";
import { Grid } from "./model.ts";
import { Workbook, needsQuote, renameSheetRefs, sheetToken } from "./workbook.ts";

test("add / names / remove / move", () => {
  const wb = new Workbook([new Grid("Data"), new Grid("Summary")]);
  assert.deepEqual(wb.names(), ["Data", "Summary"]);
  wb.add("Notes");
  assert.equal(wb.count(), 3);
  wb.move("Notes", 0);
  assert.deepEqual(wb.names(), ["Notes", "Data", "Summary"]);
  wb.remove("Data");
  assert.deepEqual(wb.names(), ["Notes", "Summary"]);
  assert.throws(() => wb.add("Notes"));
});

test("cross-sheet evaluation", () => {
  const wb = new Workbook([
    new Grid("Sheet1", { A1: "=Sheet2!A1*2" }),
    new Grid("Sheet2", { A1: "21" }),
  ]);
  assert.equal(wb.value("Sheet1", "A1"), 42);
  assert.equal(wb.display("Sheet1", "A1"), "42");
});

test("needsQuote / sheetToken", () => {
  assert.equal(needsQuote("Sheet1"), false);
  assert.equal(needsQuote("My Sheet"), true);
  assert.equal(sheetToken("Sheet1"), "Sheet1");
  assert.equal(sheetToken("My Sheet"), "'My Sheet'");
  assert.equal(sheetToken("O'Brien"), "'O''Brien'");
});

test("renameSheetRefs rewrites bare and quoted prefixes, skips strings", () => {
  assert.equal(renameSheetRefs("=Sheet2!A1+1", "Sheet2", "Data"), "=Data!A1+1");
  assert.equal(renameSheetRefs("=Sheet2!A1", "Sheet2", "My Data"), "='My Data'!A1");
  assert.equal(renameSheetRefs('="Sheet2!A1"&Sheet2!A1', "Sheet2", "Data"), '="Sheet2!A1"&Data!A1');
  assert.equal(renameSheetRefs("=A1+1", "Sheet2", "Data"), "=A1+1"); // unqualified untouched
});

test("rename updates references across the workbook and still evaluates", () => {
  const wb = new Workbook([
    new Grid("Sheet1", { A1: "=Sheet2!A1+Sheet2!A2" }),
    new Grid("Sheet2", { A1: "10", A2: "5" }),
  ]);
  wb.rename("Sheet2", "Inputs");
  assert.deepEqual(wb.names(), ["Sheet1", "Inputs"]);
  assert.equal(wb.sheet("Sheet1").getRaw("A1"), "=Inputs!A1+Inputs!A2");
  assert.equal(wb.value("Sheet1", "A1"), 15);
});

test("toJSON / fromJSON round-trip", () => {
  const wb = new Workbook([new Grid("S", { A1: "1", B1: "=A1+1" })]);
  const clone = Workbook.fromJSON(wb.toJSON());
  assert.deepEqual(clone.names(), ["S"]);
  assert.equal(clone.value("S", "B1"), 2);
});
