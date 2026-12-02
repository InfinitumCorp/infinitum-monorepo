import assert from "node:assert/strict";
import { test } from "node:test";
import { Grid, mapRefs } from "./model.ts";

test("set/get and evaluate", () => {
  const g = new Grid("S", { A1: "2", A2: "3", A3: "=A1+A2" });
  assert.equal(g.getRaw("A1"), "2");
  assert.equal(g.value("A3"), 5);
  assert.equal(g.display("A3"), "5");
  g.setCell("A1", "10");
  assert.equal(g.value("A3"), 13);
  g.setCell("A1", "");
  assert.equal(g.getRaw("A1"), "");
});

test("insertRow shifts data and formula refs", () => {
  const g = new Grid("S", { A1: "1", A2: "2", A3: "=A1+A2" });
  g.insertRow(1); // new blank row at index 1 (row 2)
  assert.equal(g.getRaw("A1"), "1");          // above stays
  assert.equal(g.getRaw("A2"), "");           // inserted blank
  assert.equal(g.getRaw("A3"), "2");          // old A2 moved down
  assert.equal(g.getRaw("A4"), "=A1+A3");     // formula moved + refs shifted
  assert.equal(g.value("A4"), 3);
});

test("deleteRow removes data, shifts up, #REF! on deleted target", () => {
  const g = new Grid("S", { A1: "1", A2: "2", A3: "3", B1: "=A2" });
  g.deleteRow(1); // delete row index 1 (row 2, value 2)
  assert.equal(g.getRaw("A1"), "1");
  assert.equal(g.getRaw("A2"), "3");          // old A3 shifted up
  assert.equal(g.getRaw("B1"), "=#REF!");     // ref to deleted row
  assert.equal((g.value("B1") as { code: string }).code, "#REF!");
});

test("insertCol / deleteCol rewrite column refs", () => {
  const g = new Grid("S", { A1: "1", B1: "2", C1: "=A1+B1" });
  g.insertCol(1); // blank column at B
  assert.equal(g.getRaw("A1"), "1");
  assert.equal(g.getRaw("C1"), "2");          // old B1 moved right
  assert.equal(g.getRaw("D1"), "=A1+C1");     // formula shifted
  assert.equal(g.value("D1"), 3);
  const g2 = new Grid("S", { A1: "1", B1: "2", C1: "=B1*2" });
  g2.deleteCol(1); // delete column B
  assert.equal(g2.getRaw("A1"), "1");
  assert.equal(g2.getRaw("B1"), "=#REF!*2");  // old C1 moved left, ref to B gone
});

test("fillDown / fillRight shift refs, honor $ anchors", () => {
  const g = new Grid("S", { A1: "1", A2: "2", A3: "3", B1: "=A1*2" });
  g.fillDown("B1", 3);
  assert.equal(g.getRaw("B2"), "=A2*2");
  assert.equal(g.getRaw("B3"), "=A3*2");
  assert.equal(g.value("B3"), 6);
  const h = new Grid("S", { A1: "5", B1: "=$A$1+1" });
  h.fillRight("B1", 3);
  assert.equal(h.getRaw("C1"), "=$A$1+1");    // anchored ref stays
  assert.equal(h.getRaw("D1"), "=$A$1+1");
});

test("mapRefs leaves strings and sheet-qualified refs alone", () => {
  assert.equal(mapRefs('="A1 text"&A1', (c, r) => "Z9"), '="A1 text"&Z9');
  assert.equal(mapRefs("=Sheet2!A1+A1", () => "Z9"), "=Sheet2!A1+Z9");
});
