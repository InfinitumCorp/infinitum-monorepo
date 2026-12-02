/**
 * Cumulus://Headquarters office engine — value model and coercions.
 * Faithful typed port of the Cumulus://Spreads runtime, shared by the formula engine.
 */

/** A spreadsheet error, shown as its Excel-style code (#DIV/0!, #N/A, …). */
export class FormulaError {
  readonly code: string;
  constructor(code: string) {
    this.code = code;
  }
  toString(): string {
    return this.code;
  }
}

export const err = (code: string): FormulaError => new FormulaError(code);
export const isError = (v: unknown): v is FormulaError => v instanceof FormulaError;

/** A single cell value. */
export type Scalar = number | string | boolean | FormulaError;
/** A value or a (possibly nested) range of values. */
export type Val = Scalar | Val[];

/** Coerces a value to a number, throwing a FormulaError for anything non-numeric. */
export function num(v: Val): number {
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
export const formatNumber = (n: number): string =>
  Number.isInteger(n) ? String(n) : String(Math.round(n * 1e10) / 1e10);

/** Coerces a value to display text. */
export function text(v: Val): string {
  if (isError(v)) throw v;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return formatNumber(v);
  if (Array.isArray(v)) return text(flat(v)[0] ?? "");
  return String(v);
}

/** Coerces a value to a boolean the way the sheet does (TRUE/FALSE text, numbers, blanks). */
export function truthy(v: Val): boolean {
  if (isError(v)) throw v;
  if (typeof v === "string") {
    if (/^true$/i.test(v)) return true;
    if (/^false$/i.test(v) || v === "") return false;
    return !!num(v);
  }
  return !!num(v);
}

/** Flattens a nested range to its scalar cells. */
export function flat(args: Val | Val[]): Scalar[] {
  const out: Scalar[] = [];
  const walk = (v: Val | Val[]): void => {
    if (Array.isArray(v)) for (const x of v) walk(x);
    else out.push(v);
  };
  walk(args);
  return out;
}

/** The numeric cells of a flattened range (text and blanks are skipped). */
export const numbers = (args: Val[]): number[] => flat(args).filter((v): v is number => typeof v === "number");

/**
 * A SUMIF/COUNTIF-style predicate. `=`, `<>`, `<`, `>`, `<=`, `>=` with a number or text
 * right-hand side; a bare value means equals.
 */
export function criteria(test: string): (v: Scalar) => boolean {
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(String(test));
  const op = m?.[1] || "=";
  const rhs = m?.[2] ?? "";
  const rn = Number(rhs);
  return (v: Scalar) => {
    if (isError(v)) return false;
    const both = rhs !== "" && !Number.isNaN(rn) && v !== "" && !Number.isNaN(Number(v));
    const a: number | string = both ? Number(v) : String(v ?? "").toLowerCase();
    const b: number | string = both ? rn : rhs.toLowerCase();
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
