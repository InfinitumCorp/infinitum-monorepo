# @infinitum/office

The **Cumulus://Headquarters** office engine: a typed, dependency-free library shared by
**Cumulus://Dox**, **Cumulus://Spreads** and **Cumulus://Podium**. Pure logic, fully
unit-tested, runnable on the server and in the browser.

## Spreadsheet formula engine

A faithful typed port of the Cumulus://Spreads runtime, expanded toward Excel / Google
Sheets function parity.

- Operators `+ - * / ^ &`, comparisons `= <> < > <= >=`, parentheses, `%`, string literals.
- `A1` references, `A1:B9` ranges, cross-sheet `Sheet2!A1`, `$`-anchored refs for fill/copy.
- On-demand evaluation with caching and circular-reference detection (`#CIRC!`).
- Errors: `#DIV/0! #REF! #NAME? #VALUE! #NUM! #N/A #CIRC!`.

**Functions** (lazy ones — `IF IFS SWITCH CHOOSE IFERROR IFNA` — only evaluate the branch taken):

- Aggregates: `SUM PRODUCT AVERAGE AVERAGEA MIN MAX MEDIAN MODE COUNT COUNTA COUNTBLANK`
- Stats: `STDEV STDEVP VAR VARP LARGE SMALL RANK SUMSQ SUMPRODUCT`
- Conditional: `COUNTIF SUMIF AVERAGEIF COUNTIFS SUMIFS AVERAGEIFS`
- Math/trig: `ABS SIGN ROUND ROUNDUP ROUNDDOWN CEILING FLOOR TRUNC INT MOD QUOTIENT POWER SQRT EXP LN LOG LOG10 GCD LCM PI RAND RANDBETWEEN SIN COS TAN ASIN ACOS ATAN ATAN2 DEGREES RADIANS`
- Logical: `AND OR XOR NOT TRUE FALSE`
- Text: `CONCAT CONCATENATE TEXTJOIN LEN UPPER LOWER PROPER TRIM CLEAN LEFT RIGHT MID REPT REPLACE SUBSTITUTE FIND SEARCH EXACT CHAR CODE VALUE T TEXT`
- Info: `ISBLANK ISNUMBER ISTEXT ISNONTEXT ISLOGICAL ISERROR ISERR ISNA ISEVEN ISODD N NA`
- Date: `TODAY NOW DATE YEAR MONTH DAY WEEKDAY DAYS EDATE EOMONTH DATEDIF`
- Lookup: `VLOOKUP HLOOKUP INDEX MATCH XLOOKUP`

```ts
import { workbook, display } from "@infinitum/office";
const wb = workbook([{ name: "Sheet1", cells: { A1: "2", A2: "3", B1: "=SUM(A1:A2)" } }]);
display(wb.value(0, "B1")); // "5"
```

Also exported: `colName/colIndex/parseRef/refName`, `literal`, `display`, `shiftFormula`
(fill/copy), and RFC-4180 `toCSV`/`fromCSV`.

## Spreadsheet grid model (Cumulus://Spreads)

`Grid` is a mutable single sheet with structural edits that keep formulas correct:
`setCell`/`getRaw`/`value`/`display`, `insertRow`/`deleteRow`/`insertCol`/`deleteCol`
(cell data moves and A1 references are rewritten; deleted targets become `#REF!`), and
`fillDown`/`fillRight` ($-aware). Error literals (`#REF!`, `#DIV/0!`, …) now parse and
evaluate, so a formula left pointing at a deleted cell behaves like Excel.

```ts
import { Grid } from "@infinitum/office";
const g = new Grid("Sheet1", { A1: "1", A2: "2", A3: "=A1+A2" });
g.insertRow(1);            // A3 formula follows its cells; refs shift automatically
g.display("A4");           // "3"
```

## Multi-sheet workbook (Cumulus://Spreads)

`Workbook` wraps several `Grid` sheets: `add`/`remove`/`move`/`rename` (rename rewrites every
`SheetName!` reference across all formulas, quoting names that need it), cross-sheet
evaluation (`Sheet2!A1`), `value`/`display`, and `toJSON`/`fromJSON`.

## Presentations (Cumulus://Podium)

`Deck` is an ordered list of `Slide`s (layout, title, bullets, notes) with
`addSlide`/`insertSlide`/`updateSlide`/`moveSlide`/`removeSlide` and export to Markdown, a
plain-text outline, and standalone HTML (one `<section>` per slide), plus JSON round-trip.

## Unified document model (Cumulus://Headquarters)

One surface over all three apps, matching how the suite stores docs (`<name>.<kind>.json`):

```ts
import { createDocument, documentToJSON, documentFromJSON, documentToMarkdown, fileName } from "@infinitum/office";
const doc = createDocument("spreads", "Budget");  // dox | spreads | podium
fileName(doc);                                     // "Budget.spreads.json"
const stored = documentToJSON(doc);                // { kind, name, data }
documentToMarkdown(documentFromJSON(stored));      // Markdown (table for sheets, slides for decks)
```

## Document export (Cumulus://Dox)

`htmlToText(html)` and `htmlToMarkdown(html)` turn Dox's sanitized rich-text HTML into plain
text or Markdown (headings, emphasis, links, lists, quotes, code, rules) — DOM-free so they
run anywhere.

## Tests

```
node --test --experimental-strip-types $(find src -name "*.test.ts")   # 48 tests
```

## Adoption (single source of truth)

This is the canonical engine, and the browser Spreads editor now uses it. `pnpm build:browser`
(→ `scripts/build-browser.mjs`) type-strips these modules to plain browser ES modules under
`apps/cumulus-mail/public/drive/office/`, and that app's `drive/formula.js` re-exports the
built engine (the previous standalone implementation is kept as `drive/formula.legacy.js`).
Re-run `build:browser` after changing the engine so the browser copy stays in sync.
