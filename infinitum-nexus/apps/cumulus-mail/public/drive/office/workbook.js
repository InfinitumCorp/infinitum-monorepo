/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Spreads multi-sheet workbook. Wraps several Grid sheets, evaluates cross-sheet
 * formulas (Sheet2!A1), and supports add / remove / reorder / rename — rename rewrites every
 * SheetName! reference across all formulas.
 */
import { workbook as evalWorkbook, display,                      } from "./formula.js";
import { Grid } from "./model.js";

/** Does a sheet name need '…' quoting in a reference? */
export function needsQuote(name        )          {
  return !/^[A-Za-z_][A-Za-z0-9_]*$/.test(name);
}

/** Formats a sheet name for use in a reference prefix (quoted and '' -escaped if needed). */
export function sheetToken(name        )         {
  return needsQuote(name) ? `'${name.replace(/'/g, "''")}'` : name;
}

/** Masks double-quoted string literals so a transform can't touch their contents. */
function maskStrings(formula        )                                                     {
  const lits           = [];
  const masked = formula.replace(/"(?:[^"]|"")*"/g, (m) => { lits.push(m); return `\u0000${lits.length - 1}\u0000`; });
  return { masked, restore: (s) => s.replace(/\u0000(\d+)\u0000/g, (_m, i) => lits[Number(i)] ) };
}

/** Rewrites `old!`-qualified references to `next!` in one formula (case-insensitive sheet match). */
export function renameSheetRefs(formula        , oldName        , nextName        )         {
  if (!formula.startsWith("=")) return formula;
  const { masked, restore } = maskStrings(formula);
  const token = sheetToken(nextName);
  const out = masked.replace(/('((?:[^']|'')+)'|([A-Za-z_][A-Za-z0-9_]*))!/g, (m, _q, quoted                    , bare                    ) => {
    const name = quoted !== undefined ? quoted.replace(/''/g, "'") : bare ;
    return name.toLowerCase() === oldName.toLowerCase() ? `${token}!` : m;
  });
  return restore(out);
}

export class Workbook {
          sheets         = [];

  constructor(sheets         = []) {
    for (const s of sheets) this.add(s);
  }

  /** Sheet names in order. */
  names()           {
    return this.sheets.map((s) => s.name);
  }

  count()         {
    return this.sheets.length;
  }

          indexOf(name        )         {
    return this.sheets.findIndex((s) => s.name.toLowerCase() === name.toLowerCase());
  }

  sheet(name        )       {
    const g = this.sheets[this.indexOf(name)];
    if (!g) throw new Error(`No sheet named ${name}`);
    return g;
  }

  add(sheet               )       {
    const grid = typeof sheet === "string" ? new Grid(sheet) : sheet;
    if (this.indexOf(grid.name) >= 0) throw new Error(`A sheet named ${grid.name} already exists`);
    this.sheets.push(grid);
    return grid;
  }

  remove(name        )       {
    const i = this.indexOf(name);
    if (i < 0) throw new Error(`No sheet named ${name}`);
    this.sheets.splice(i, 1);
  }

  /** Moves a sheet to a new position. */
  move(name        , toIndex        )       {
    const i = this.indexOf(name);
    if (i < 0) throw new Error(`No sheet named ${name}`);
    const [g] = this.sheets.splice(i, 1);
    this.sheets.splice(Math.max(0, Math.min(toIndex, this.sheets.length)), 0, g );
  }

  /** Renames a sheet and rewrites every `old!` reference across the workbook. */
  rename(oldName        , nextName        )       {
    const i = this.indexOf(oldName);
    if (i < 0) throw new Error(`No sheet named ${oldName}`);
    if (this.indexOf(nextName) >= 0 && this.indexOf(nextName) !== i) throw new Error(`A sheet named ${nextName} already exists`);
    this.sheets[i] .name = nextName;
    for (const g of this.sheets) for (const ref of g.refs()) {
      const raw = g.getRaw(ref);
      if (raw.startsWith("=")) g.setCell(ref, renameSheetRefs(raw, oldName, nextName));
    }
  }

          allSheets()          {
    return this.sheets.map((s) => s.toSheet());
  }

  value(sheetName        , ref        )      {
    const si = this.indexOf(sheetName);
    if (si < 0) throw new Error(`No sheet named ${sheetName}`);
    return evalWorkbook(this.allSheets()).value(si, ref);
  }

  display(sheetName        , ref        , fmt         )               {
    return display(this.value(sheetName, ref), fmt);
  }

  toJSON()                                                                {
    return { sheets: this.sheets.map((s) => ({ name: s.name, cells: Object.fromEntries(s.refs().map((r) => [r, s.getRaw(r)])) })) };
  }

  static fromJSON(data                                                               )           {
    return new Workbook((data.sheets ?? []).map((s) => new Grid(s.name, s.cells)));
  }
}
