/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Spreads grid model — a mutable single sheet with structural edits that keep
 * formulas correct. Insert/delete row or column shifts cell data and rewrites A1 references
 * (deleted targets become #REF!); fill copies a formula with $-aware reference shifting.
 *
 * References are treated as same-sheet (no Sheet2! prefix) for structural edits; sheet-qualified
 * references are left untouched.
 */
import { workbook, colIndex, colName, display, parseRef, refName, shiftFormula,                      } from "./formula.js";

/** Rewrites every bare A1 reference in a formula via `mapper`, which returns a new ref or "#REF!". */
export function mapRefs(raw        , mapper                                                                                  )         {
  if (!raw.startsWith("=")) return raw;
  // Leading (?<![!'...]) skips sheet-qualified refs and name characters; trailing skips function names.
  return raw.replace(/("[^"]*")|(?<![!'A-Za-z0-9_])(\$?)([A-Z]{1,3})(\$?)([0-9]{1,6})(?![A-Za-z0-9_(])/g, (m, str, c$, col, r$, row) => {
    if (str) return str;
    return mapper(colIndex(col), Number(row) - 1, !!c$, !!r$);
  });
}

export class Grid {
  name        ;
          cells = new Map                ();

  constructor(name = "Sheet1", cells                         = {}) {
    this.name = name;
    for (const [ref, raw] of Object.entries(cells)) if (raw !== "") this.cells.set(ref, raw);
  }

  /** Raw text of a cell (""/absent → ""). */
  getRaw(ref        )         {
    return this.cells.get(ref) ?? "";
  }

  setCell(ref        , raw        )       {
    if (!parseRef(ref)) throw new Error(`Bad cell ref: ${ref}`);
    if (raw === "") this.cells.delete(ref);
    else this.cells.set(ref, raw);
  }

  /** All occupied refs. */
  refs()           {
    return [...this.cells.keys()];
  }

  /** Evaluated value of a cell. */
  value(ref        )      {
    return workbook([this.toSheet()]) .value(0, ref);
  }

  /** What a cell shows (evaluated + formatted). */
  display(ref        , fmt         )         {
    return display(this.value(ref), fmt);
  }

  toSheet()        {
    const cells                         = {};
    for (const [k, v] of this.cells) cells[k] = v;
    return { name: this.name, cells };
  }

  /** Rebuilds the cell map after a structural edit: moves data and rewrites formulas. */
          rebuild(move                                                                   , remap                                                                )       {
    const next = new Map                ();
    for (const [ref, raw] of this.cells) {
      const pos = parseRef(ref) ;
      const dest = move(pos.col, pos.row);
      if (!dest) continue; // cell sits on a deleted row/column: drop it
      const rewritten = raw.startsWith("=") ? mapRefs(raw, remap) : raw;
      next.set(refName(dest.col, dest.row), rewritten);
    }
    this.cells = next;
  }

  insertRow(at        )       {
    this.rebuild(
      (c, r) => ({ col: c, row: r >= at ? r + 1 : r }),
      (c, r) => refName(c, r >= at ? r + 1 : r),
    );
  }

  deleteRow(at        )       {
    this.rebuild(
      (c, r) => (r === at ? null : { col: c, row: r > at ? r - 1 : r }),
      (c, r) => (r === at ? "#REF!" : refName(c, r > at ? r - 1 : r)),
    );
  }

  insertCol(at        )       {
    this.rebuild(
      (c, r) => ({ col: c >= at ? c + 1 : c, row: r }),
      (c, r) => refName(c >= at ? c + 1 : c, r),
    );
  }

  deleteCol(at        )       {
    this.rebuild(
      (c, r) => (c === at ? null : { col: c > at ? c - 1 : c, row: r }),
      (c, r) => (c === at ? "#REF!" : refName(c > at ? c - 1 : c, r)),
    );
  }

  /** Copies `fromRef` into each cell of the vertical range below it (inclusive toRow), shifting refs. */
  fillDown(fromRef        , toRow        )       {
    const from = parseRef(fromRef);
    if (!from) throw new Error(`Bad ref: ${fromRef}`);
    const raw = this.getRaw(fromRef);
    for (let r = from.row + 1; r <= toRow; r++) this.setCell(refName(from.col, r), shiftFormula(raw, 0, r - from.row));
  }

  /** Copies `fromRef` rightward across the row (inclusive toCol), shifting refs. */
  fillRight(fromRef        , toCol        )       {
    const from = parseRef(fromRef);
    if (!from) throw new Error(`Bad ref: ${fromRef}`);
    const raw = this.getRaw(fromRef);
    for (let c = from.col + 1; c <= toCol; c++) this.setCell(refName(c, from.row), shiftFormula(raw, c - from.col, 0));
  }
}

export { colName, colIndex };
