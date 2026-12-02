/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Headquarters office engine — value model and coercions.
 * Faithful typed port of the Cumulus://Spreads runtime, shared by the formula engine.
 */

/** A spreadsheet error, shown as its Excel-style code (#DIV/0!, #N/A, …). */
export class FormulaError {
           code        ;
  constructor(code        ) {
    this.code = code;
  }
  toString()         {
    return this.code;
  }
}

export const err = (code        )               => new FormulaError(code);
export const isError = (v         )                    => v instanceof FormulaError;

/** A single cell value. */
                                                              
/** A value or a (possibly nested) range of values. */
                                 

/** Coerces a value to a number, throwing a FormulaError for anything non-numeric. */
export function num(v     )         {
  if (isError(v)) throw v;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v === "" || v == null) return 0;
  if (Array.isArray(v)) return num(flat(v)[0] ?? "");
  const n = Number(String(v).replace(/,/g, ""));
  if (Number.isNaN(n)) throw err("#VALUE!");
  return n;
}

/** Formats a finite number without trailing floating-point noise. */
export const formatNumber = (n        )         =>
  Number.isInteger(n) ? String(n) : String(Math.round(n * 1e10) / 1e10);

/** Coerces a value to display text. */
export function text(v     )         {
  if (isError(v)) throw v;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return formatNumber(v);
  if (Array.isArray(v)) return text(flat(v)[0] ?? "");
  return String(v);
}

/** Coerces a value to a boolean the way the sheet does (TRUE/FALSE text, numbers, blanks). */
export function truthy(v     )          {
  if (isError(v)) throw v;
  if (typeof v === "string") {
    if (/^true$/i.test(v)) return true;
    if (/^false$/i.test(v) || v === "") return false;
    return !!num(v);
  }
  return !!num(v);
}

/** Flattens a nested range to its scalar cells. */
export function flat(args             )           {
  const out           = [];
  const walk = (v             )       => {
    if (Array.isArray(v)) for (const x of v) walk(x);
    else out.push(v);
  };
  walk(args);
  return out;
}

/** The numeric cells of a flattened range (text and blanks are skipped). */
export const numbers = (args       )           => flat(args).filter((v)              => typeof v === "number");

/**
 * A SUMIF/COUNTIF-style predicate. `=`, `<>`, `<`, `>`, `<=`, `>=` with a number or text
 * right-hand side; a bare value means equals.
 */
export function criteria(test        )                         {
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(String(test));
  const op = m?.[1] || "=";
  const rhs = m?.[2] ?? "";
  const rn = Number(rhs);
  return (v        ) => {
    if (isError(v)) return false;
    const both = rhs !== "" && !Number.isNaN(rn) && v !== "" && !Number.isNaN(Number(v));
    const a                  = both ? Number(v) : String(v ?? "").toLowerCase();
    const b                  = both ? rn : rhs.toLowerCase();
    switch (op) {
      case "=": return a === b;
      case "<>": return a !== b;
      case "<": return a < b;
      case ">": return a > b;
      case "<=": return a <= b;
      default: return a >= b;
    }
  };
}
