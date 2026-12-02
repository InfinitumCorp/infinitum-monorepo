import assert from "node:assert/strict";
import { test } from "node:test";
import { colIndex, colName, display, fromCSV, isError, literal, parseRef, refName, shiftFormula, toCSV, workbook, type Sheet } from "./formula.ts";

/** Evaluate a single formula in a one-sheet workbook with optional seed cells. */
function evalCell(formula: string, cells: Record<string, string> = {}): unknown {
  const sheets: Sheet[] = [{ name: "Sheet1", cells: { A0: formula, ...cells } }];
  // Use a real ref so the engine reads A0 we placed. Put formula at Z1 to avoid clashes.
  sheets[0]!.cells = { ...cells, Z1: formula };
  const wb = workbook(sheets);
  return wb.value(0, "Z1");
}

test("column name <-> index round-trips", () => {
  assert.equal(colName(0), "A");
  assert.equal(colName(25), "Z");
  assert.equal(colName(26), "AA");
  assert.equal(colIndex("A"), 0);
  assert.equal(colIndex("AA"), 26);
  assert.deepEqual(parseRef("B3"), { col: 1, row: 2 });
  assert.equal(refName(1, 2), "B3");
});

test("literal parsing", () => {
  assert.equal(literal("42"), 42);
  assert.equal(literal("3.14"), 3.14);
  assert.equal(literal("1,234.5"), 1234.5);
  assert.equal(literal("50%"), 0.5);
  assert.equal(literal("TRUE"), true);
  assert.equal(literal("hello"), "hello");
});

test("arithmetic and precedence", () => {
  assert.equal(evalCell("=1+2*3"), 7);
  assert.equal(evalCell("=(1+2)*3"), 9);
  assert.equal(evalCell("=2^3^2"), 512); // right-assoc
  assert.equal(evalCell("=10/4"), 2.5);
  assert.equal(evalCell('="a"&"b"&1'), "ab1");
});

test("comparisons return booleans", () => {
  assert.equal(evalCell("=1<2"), true);
  assert.equal(evalCell("=2<=2"), true);
  assert.equal(evalCell("=3<>3"), false);
  assert.equal(evalCell('="a"="A"'), true); // case-insensitive text compare
});

test("references and ranges", () => {
  const cells = { A1: "1", A2: "2", A3: "3", B1: "10" };
  assert.equal(evalCell("=A1+B1", cells), 11);
  assert.equal(evalCell("=SUM(A1:A3)", cells), 6);
  assert.equal(evalCell("=AVERAGE(A1:A3)", cells), 2);
  assert.equal(evalCell("=MAX(A1:A3)", cells), 3);
});

test("errors: div by zero, bad name, circular", () => {
  assert.equal((evalCell("=1/0") as { code: string }).code, "#DIV/0!");
  assert.equal((evalCell("=NOTAFUNC(1)") as { code: string }).code, "#NAME?");
  const wb = workbook([{ name: "S", cells: { A1: "=A1" } }]);
  assert.equal((wb.value(0, "A1") as { code: string }).code, "#CIRC!");
});

test("logical + lazy IF/IFS/SWITCH/IFERROR", () => {
  assert.equal(evalCell('=IF(1>0,"yes","no")'), "yes");
  assert.equal(evalCell('=IF(1>2,"yes","no")'), "no");
  assert.equal(evalCell("=IFERROR(1/0,42)"), 42);
  assert.equal(evalCell('=IFS(FALSE,"a",TRUE,"b")'), "b");
  assert.equal(evalCell('=SWITCH(2,1,"one",2,"two","other")'), "two");
  assert.equal(evalCell('=SWITCH(9,1,"one","default")'), "default");
  assert.equal(evalCell('=CHOOSE(2,"a","b","c")'), "b");
  assert.equal(evalCell("=AND(1>0, 2>1)"), true);
  assert.equal(evalCell("=XOR(TRUE,TRUE,TRUE)"), true);
});

test("expanded math", () => {
  assert.equal(evalCell("=CEILING(4.2)"), 5);
  assert.equal(evalCell("=FLOOR(4.8)"), 4);
  assert.equal(evalCell("=GCD(12,18)"), 6);
  assert.equal(evalCell("=LCM(4,6)"), 12);
  assert.equal(evalCell("=MOD(-3,5)"), 2);
  assert.equal(evalCell("=TRUNC(3.99)"), 3);
  assert.equal(Math.round(evalCell("=DEGREES(PI())") as number), 180);
  assert.equal(evalCell("=POWER(2,10)"), 1024);
});

test("stats: STDEV/VAR/MEDIAN/LARGE/SMALL/RANK", () => {
  const c = { A1: "2", A2: "4", A3: "4", A4: "4", A5: "5", A6: "5", A7: "7", A8: "9" };
  assert.equal(evalCell("=STDEVP(A1:A8)", c), 2);
  assert.equal(evalCell("=VARP(A1:A8)", c), 4);
  assert.equal(evalCell("=MEDIAN(A1:A8)", c), 4.5);
  assert.equal(evalCell("=LARGE(A1:A8,1)", c), 9);
  assert.equal(evalCell("=SMALL(A1:A8,2)", c), 4);
  assert.equal(evalCell("=RANK(7,A1:A8)", c), 2);
});

test("conditional aggregates + multi-criteria", () => {
  const c = { A1: "apple", A2: "banana", A3: "apple", B1: "3", B2: "5", B3: "7" };
  assert.equal(evalCell('=COUNTIF(A1:A3,"apple")', c), 2);
  assert.equal(evalCell('=SUMIF(A1:A3,"apple",B1:B3)', c), 10);
  assert.equal(evalCell('=SUMIFS(B1:B3,A1:A3,"apple")', c), 10);
  assert.equal(evalCell('=COUNTIFS(A1:A3,"apple",B1:B3,">4")', c), 1);
  assert.equal(evalCell("=SUMIF(B1:B3,\">4\")", c), 12);
});

test("text functions", () => {
  assert.equal(evalCell('=UPPER("abc")'), "ABC");
  assert.equal(evalCell('=LEFT("hello",2)'), "he");
  assert.equal(evalCell('=MID("hello",2,3)'), "ell");
  assert.equal(evalCell('=LEN("héllo")'), 5);
  assert.equal(evalCell('=TRIM("  a   b  ")'), "a b");
  assert.equal(evalCell('=SUBSTITUTE("a-b-c","-","_")'), "a_b_c");
  assert.equal(evalCell('=TEXTJOIN(",",TRUE,"a","","b")'), "a,b");
  assert.equal(evalCell('=REPT("ab",3)'), "ababab");
  assert.equal(evalCell('=PROPER("hello world")'), "Hello World");
  assert.equal(evalCell('=EXACT("a","A")'), false);
});

test("lookup functions", () => {
  const c = { A1: "x", A2: "y", A3: "z", B1: "10", B2: "20", B3: "30" };
  assert.equal(evalCell('=VLOOKUP("y",A1:B3,2,FALSE)', c), 20);
  assert.equal(evalCell('=MATCH("z",A1:A3)', c), 3);
  assert.equal(evalCell("=INDEX(B1:B3,2)", c), 20);
  assert.equal(evalCell('=XLOOKUP("y",A1:A3,B1:B3)', c), 20);
  assert.equal(evalCell('=HLOOKUP("b",A1:C2,2)', { A1: "a", B1: "b", C1: "c", A2: "1", B2: "2", C2: "3" }), 2);
});

test("date functions", () => {
  assert.equal(evalCell('=YEAR("2026-12-02")'), 2026);
  assert.equal(evalCell('=MONTH("2026-12-02")'), 12);
  assert.equal(evalCell('=DAY("2026-12-02")'), 2);
  assert.equal(evalCell('=DATE(2026,12,2)'), "2026-12-02");
  assert.equal(evalCell('=DAYS("2026-12-10","2026-12-02")'), 8);
  assert.equal(evalCell('=EOMONTH("2026-12-02",0)'), "2026-12-31");
  assert.equal(evalCell('=DATEDIF("2026-01-01","2026-12-02","M")'), 11);
});

test("cross-sheet references", () => {
  const sheets: Sheet[] = [
    { name: "Sheet1", cells: { A1: "=Sheet2!A1*2" } },
    { name: "Sheet2", cells: { A1: "21" } },
  ];
  assert.equal(workbook(sheets).value(0, "A1"), 42);
});

test("display formatting", () => {
  assert.equal(display(0.5, "pct"), "50%");
  assert.equal(display(1234.5, "num2"), "1,234.50");
  assert.equal(display(true), "TRUE");
});

test("shiftFormula for fill/copy with $ anchors", () => {
  assert.equal(shiftFormula("=A1+B1", 1, 0), "=B1+C1");
  assert.equal(shiftFormula("=A1+B1", 0, 2), "=A3+B3");
  assert.equal(shiftFormula("=$A$1+B1", 1, 1), "=$A$1+C2");
});

test("CSV round-trip", () => {
  const rows = [["a", "b,c", 'd"e'], ["1", "2", "3"]];
  const csv = toCSV(rows);
  assert.equal(fromCSV(csv).length, 2);
  assert.deepEqual(fromCSV(csv)[0], ["a", "b,c", 'd"e']);
});

test("isError guard", () => {
  assert.equal(isError(evalCell("=1/0")), true);
  assert.equal(isError(42), false);
});
