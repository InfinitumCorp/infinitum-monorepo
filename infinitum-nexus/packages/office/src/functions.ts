/**
 * Cumulus://Headquarters office engine — spreadsheet function library.
 * Pure functions toward Excel / Google Sheets parity. Each takes already-evaluated
 * arguments: range functions (listed in RANGE_FUNCS) receive nested ranges; the rest
 * receive scalars. Lazy functions (IF, IFS, SWITCH, CHOOSE, IFERROR, IFNA) live in the
 * evaluator, not here.
 */
import { err, flat, formatNumber, isError, num, numbers, text, truthy, type Scalar, type Val } from "./values.ts";

const arg = (a: Val[], i: number): Val => (a[i] === undefined ? "" : (a[i] as Val));
const opt = (a: Val[], i: number, d: number): number => (a[i] === undefined ? d : num(a[i] as Val));
const sorted = (a: Val[]): number[] => numbers(a).sort((x, y) => x - y);

/** Builds a criteria predicate from a value (shared with values.criteria semantics). */
function crit(test: Val): (v: Scalar) => boolean {
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(text(test));
  const op = m?.[1] || "=";
  const rhs = m?.[2] ?? "";
  const rn = Number(rhs);
  return (v) => {
    if (isError(v)) return false;
    const both = rhs !== "" && !Number.isNaN(rn) && v !== "" && !Number.isNaN(Number(v));
    const x: number | string = both ? Number(v) : String(v ?? "").toLowerCase();
    const y: number | string = both ? rn : rhs.toLowerCase();
    return op === "=" ? x === y : op === "<>" ? x !== y : op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
  };
}

/** Applies paired (range, criteria) filters and returns the surviving row indices. */
function matchRows(pairs: Val[], start: number): number[] {
  const first = flat([pairs[start] ?? ""]);
  let keep = first.map((_, i) => i);
  for (let p = start; p + 1 < pairs.length; p += 2) {
    const range = flat([pairs[p] ?? ""]);
    const f = crit(pairs[p + 1] ?? "");
    keep = keep.filter((i) => f(range[i] ?? ""));
  }
  return keep;
}

export const FUNCS: Record<string, (a: Val[]) => Val> = {};

/* ---------------- aggregates ---------------- */
Object.assign(FUNCS, {
  SUM: (a: Val[]) => numbers(a).reduce((x, y) => x + y, 0),
  PRODUCT: (a: Val[]) => numbers(a).reduce((x, y) => x * y, 1),
  AVERAGE: (a: Val[]) => { const n = numbers(a); if (!n.length) throw err("#DIV/0!"); return n.reduce((x, y) => x + y, 0) / n.length; },
  AVERAGEA: (a: Val[]) => { const f = flat(a).filter((v) => v !== "" && v != null); if (!f.length) throw err("#DIV/0!"); return f.reduce((x: number, v) => x + (typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : 0), 0) / f.length; },
  MIN: (a: Val[]) => { const n = numbers(a); return n.length ? Math.min(...n) : 0; },
  MAX: (a: Val[]) => { const n = numbers(a); return n.length ? Math.max(...n) : 0; },
  MEDIAN: (a: Val[]) => { const n = sorted(a); if (!n.length) throw err("#NUM!"); const m = n.length >> 1; return n.length % 2 ? n[m]! : (n[m - 1]! + n[m]!) / 2; },
  MODE: (a: Val[]) => { const n = numbers(a); const c = new Map<number, number>(); let best = NaN, bc = 0; for (const x of n) { const k = (c.get(x) ?? 0) + 1; c.set(x, k); if (k > bc) { bc = k; best = x; } } if (bc < 2) throw err("#N/A"); return best; },
  COUNT: (a: Val[]) => numbers(a).length,
  COUNTA: (a: Val[]) => flat(a).filter((v) => v !== "" && v != null).length,
  COUNTBLANK: (a: Val[]) => flat(a).filter((v) => v === "" || v == null).length,
  LARGE: (a: Val[]) => { const n = numbers([a[0] ?? ""]).sort((x, y) => x - y); const k = num(arg(a, 1)); if (k < 1 || k > n.length) throw err("#NUM!"); return n[n.length - k]!; },
  SMALL: (a: Val[]) => { const n = numbers([a[0] ?? ""]).sort((x, y) => x - y); const k = num(arg(a, 1)); if (k < 1 || k > n.length) throw err("#NUM!"); return n[k - 1]!; },
  RANK: (a: Val[]) => { const x = num(arg(a, 0)); const n = numbers([a[1] ?? ""]); const asc = a[2] !== undefined && truthy(a[2]); const s = [...n].sort((p, q) => (asc ? p - q : q - p)); const i = s.indexOf(x); if (i < 0) throw err("#N/A"); return i + 1; },
  STDEV: (a: Val[]) => Math.sqrt(variance(numbers(a), true)),
  STDEVP: (a: Val[]) => Math.sqrt(variance(numbers(a), false)),
  VAR: (a: Val[]) => variance(numbers(a), true),
  VARP: (a: Val[]) => variance(numbers(a), false),
  SUMSQ: (a: Val[]) => numbers(a).reduce((x, y) => x + y * y, 0),
  SUMPRODUCT: (a: Val[]) => { const cols = a.map((r) => flat([r])); const len = Math.max(0, ...cols.map((c) => c.length)); let total = 0; for (let i = 0; i < len; i++) { let p = 1; for (const c of cols) p *= Number(c[i] ?? 0) || 0; total += p; } return total; },
});

function variance(n: number[], sample: boolean): number {
  if (n.length < (sample ? 2 : 1)) throw err("#DIV/0!");
  const mean = n.reduce((x, y) => x + y, 0) / n.length;
  const ss = n.reduce((x, y) => x + (y - mean) ** 2, 0);
  return ss / (n.length - (sample ? 1 : 0));
}

/* ---------------- conditional aggregates ---------------- */
Object.assign(FUNCS, {
  COUNTIF: (a: Val[]) => { const f = crit(flat([a[1] ?? ""])[0] ?? ""); return flat([a[0] ?? ""]).filter(f).length; },
  SUMIF: (a: Val[]) => { const range = flat([a[0] ?? ""]); const sums = a[2] !== undefined ? flat([a[2]]) : range; const f = crit(flat([a[1] ?? ""])[0] ?? ""); return range.reduce((t, v, i) => (f(v) ? t + (Number(sums[i]) || 0) : t), 0); },
  AVERAGEIF: (a: Val[]) => { const range = flat([a[0] ?? ""]); const vals = a[2] !== undefined ? flat([a[2]]) : range; const f = crit(flat([a[1] ?? ""])[0] ?? ""); const hit = range.map((v, i) => (f(v) ? Number(vals[i]) : NaN)).filter((n) => !Number.isNaN(n)); if (!hit.length) throw err("#DIV/0!"); return hit.reduce((x, y) => x + y, 0) / hit.length; },
  COUNTIFS: (a: Val[]) => matchRows(a, 0).length,
  SUMIFS: (a: Val[]) => { const sum = flat([a[0] ?? ""]); return matchRows(a, 1).reduce((t, i) => t + (Number(sum[i]) || 0), 0); },
  AVERAGEIFS: (a: Val[]) => { const sum = flat([a[0] ?? ""]); const rows = matchRows(a, 1); if (!rows.length) throw err("#DIV/0!"); return rows.reduce((t, i) => t + (Number(sum[i]) || 0), 0) / rows.length; },
});

/* ---------------- math + trig ---------------- */
Object.assign(FUNCS, {
  ABS: (a: Val[]) => Math.abs(num(arg(a, 0))),
  SIGN: (a: Val[]) => Math.sign(num(arg(a, 0))),
  ROUND: (a: Val[]) => { const f = 10 ** opt(a, 1, 0); return Math.round(num(arg(a, 0)) * f) / f; },
  ROUNDUP: (a: Val[]) => { const f = 10 ** opt(a, 1, 0); const x = num(arg(a, 0)); return (x < 0 ? -Math.ceil(-x * f) : Math.ceil(x * f)) / f; },
  ROUNDDOWN: (a: Val[]) => { const f = 10 ** opt(a, 1, 0); return Math.trunc(num(arg(a, 0)) * f) / f; },
  CEILING: (a: Val[]) => { const s = opt(a, 1, 1); if (s === 0) return 0; return Math.ceil(num(arg(a, 0)) / s) * s; },
  FLOOR: (a: Val[]) => { const s = opt(a, 1, 1); if (s === 0) return 0; return Math.floor(num(arg(a, 0)) / s) * s; },
  TRUNC: (a: Val[]) => { const f = 10 ** opt(a, 1, 0); return Math.trunc(num(arg(a, 0)) * f) / f; },
  INT: (a: Val[]) => Math.floor(num(arg(a, 0))),
  MOD: (a: Val[]) => { const d = num(arg(a, 1)); if (d === 0) throw err("#DIV/0!"); const x = num(arg(a, 0)); return x - d * Math.floor(x / d); },
  QUOTIENT: (a: Val[]) => { const d = num(arg(a, 1)); if (d === 0) throw err("#DIV/0!"); return Math.trunc(num(arg(a, 0)) / d); },
  POWER: (a: Val[]) => num(arg(a, 0)) ** num(arg(a, 1)),
  SQRT: (a: Val[]) => { const x = num(arg(a, 0)); if (x < 0) throw err("#NUM!"); return Math.sqrt(x); },
  EXP: (a: Val[]) => Math.exp(num(arg(a, 0))),
  LN: (a: Val[]) => { const x = num(arg(a, 0)); if (x <= 0) throw err("#NUM!"); return Math.log(x); },
  LOG: (a: Val[]) => { const x = num(arg(a, 0)); const b = opt(a, 1, 10); if (x <= 0 || b <= 0) throw err("#NUM!"); return Math.log(x) / Math.log(b); },
  LOG10: (a: Val[]) => { const x = num(arg(a, 0)); if (x <= 0) throw err("#NUM!"); return Math.log10(x); },
  GCD: (a: Val[]) => numbers(a).map((n) => Math.abs(Math.trunc(n))).reduce((x, y) => { while (y) { [x, y] = [y, x % y]; } return x; }, 0),
  LCM: (a: Val[]) => numbers(a).map((n) => Math.abs(Math.trunc(n))).reduce((x, y) => { if (x === 0 || y === 0) return 0; let p = x, q = y; while (q) { [p, q] = [q, p % q]; } return (x / p) * y; }, 1),
  PI: () => Math.PI,
  RAND: () => Math.random(),
  RANDBETWEEN: (a: Val[]) => { const lo = Math.ceil(num(arg(a, 0))); const hi = Math.floor(num(arg(a, 1))); return lo + Math.floor(Math.random() * (hi - lo + 1)); },
  SIN: (a: Val[]) => Math.sin(num(arg(a, 0))), COS: (a: Val[]) => Math.cos(num(arg(a, 0))), TAN: (a: Val[]) => Math.tan(num(arg(a, 0))),
  ASIN: (a: Val[]) => Math.asin(num(arg(a, 0))), ACOS: (a: Val[]) => Math.acos(num(arg(a, 0))), ATAN: (a: Val[]) => Math.atan(num(arg(a, 0))),
  ATAN2: (a: Val[]) => Math.atan2(num(arg(a, 1)), num(arg(a, 0))),
  DEGREES: (a: Val[]) => (num(arg(a, 0)) * 180) / Math.PI,
  RADIANS: (a: Val[]) => (num(arg(a, 0)) * Math.PI) / 180,
});

/* ---------------- logical ---------------- */
Object.assign(FUNCS, {
  AND: (a: Val[]) => flat(a).every((v) => truthy(v)),
  OR: (a: Val[]) => flat(a).some((v) => truthy(v)),
  XOR: (a: Val[]) => flat(a).reduce((acc, v) => acc !== truthy(v), false),
  NOT: (a: Val[]) => !truthy(arg(a, 0)),
  TRUE: () => true,
  FALSE: () => false,
});

/* ---------------- text ---------------- */
Object.assign(FUNCS, {
  CONCAT: (a: Val[]) => flat(a).map(text).join(""),
  CONCATENATE: (a: Val[]) => flat(a).map(text).join(""),
  TEXTJOIN: (a: Val[]) => { const sep = text(arg(a, 0)); const skip = truthy(flat([a[1] ?? ""])[0] ?? false); return flat(a.slice(2)).map(text).filter((s) => !skip || s !== "").join(sep); },
  LEN: (a: Val[]) => text(arg(a, 0)).length,
  UPPER: (a: Val[]) => text(arg(a, 0)).toUpperCase(),
  LOWER: (a: Val[]) => text(arg(a, 0)).toLowerCase(),
  PROPER: (a: Val[]) => text(arg(a, 0)).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  TRIM: (a: Val[]) => text(arg(a, 0)).trim().replace(/\s+/g, " "),
  CLEAN: (a: Val[]) => text(arg(a, 0)).replace(/[\x00-\x1f]/g, ""),
  LEFT: (a: Val[]) => text(arg(a, 0)).slice(0, opt(a, 1, 1)),
  RIGHT: (a: Val[]) => { const s = text(arg(a, 0)); const n = opt(a, 1, 1); return n ? s.slice(-n) : ""; },
  MID: (a: Val[]) => text(arg(a, 0)).substr(num(arg(a, 1)) - 1, num(arg(a, 2))),
  REPT: (a: Val[]) => { const n = num(arg(a, 1)); if (n < 0) throw err("#VALUE!"); return text(arg(a, 0)).repeat(n); },
  REPLACE: (a: Val[]) => { const s = text(arg(a, 0)); const start = num(arg(a, 1)) - 1; const len = num(arg(a, 2)); return s.slice(0, start) + text(arg(a, 3)) + s.slice(start + len); },
  SUBSTITUTE: (a: Val[]) => text(arg(a, 0)).split(text(arg(a, 1))).join(text(arg(a, 2))),
  FIND: (a: Val[]) => { const i = text(arg(a, 1)).indexOf(text(arg(a, 0)), opt(a, 2, 1) - 1); if (i < 0) throw err("#VALUE!"); return i + 1; },
  SEARCH: (a: Val[]) => { const i = text(arg(a, 1)).toLowerCase().indexOf(text(arg(a, 0)).toLowerCase(), opt(a, 2, 1) - 1); if (i < 0) throw err("#VALUE!"); return i + 1; },
  EXACT: (a: Val[]) => text(arg(a, 0)) === text(arg(a, 1)),
  CHAR: (a: Val[]) => String.fromCharCode(num(arg(a, 0))),
  CODE: (a: Val[]) => { const s = text(arg(a, 0)); if (!s) throw err("#VALUE!"); return s.charCodeAt(0); },
  VALUE: (a: Val[]) => num(arg(a, 0)),
  T: (a: Val[]) => (typeof arg(a, 0) === "string" ? (arg(a, 0) as string) : ""),
  TEXT: (a: Val[]) => {
    const v = num(arg(a, 0)); const f = text(arg(a, 1));
    if (/^0%$|^0\.0+%$/.test(f)) { const dp = (f.replace(/[0%]/g, (c) => (c === "." ? "." : "")).length); const d = f.includes(".") ? f.split(".")[1]!.replace("%", "").length : 0; return `${(v * 100).toFixed(d)}%`; }
    const m = /^0(\.0+)?$/.exec(f); if (m) return v.toFixed(m[1] ? m[1].length - 1 : 0);
    if (f === "0,000" || f === "#,##0") return Math.round(v).toLocaleString("en-US");
    return formatNumber(v);
  },
});

/* ---------------- info ---------------- */
Object.assign(FUNCS, {
  ISBLANK: (a: Val[]) => arg(a, 0) === "" || a[0] == null,
  ISNUMBER: (a: Val[]) => typeof arg(a, 0) === "number",
  ISTEXT: (a: Val[]) => typeof arg(a, 0) === "string" && arg(a, 0) !== "",
  ISNONTEXT: (a: Val[]) => !(typeof arg(a, 0) === "string" && arg(a, 0) !== ""),
  ISLOGICAL: (a: Val[]) => typeof arg(a, 0) === "boolean",
  ISERROR: (a: Val[]) => isError(a[0]),
  ISERR: (a: Val[]) => isError(a[0]) && (a[0] as import("./values.ts").FormulaError).code !== "#N/A",
  ISNA: (a: Val[]) => isError(a[0]) && (a[0] as import("./values.ts").FormulaError).code === "#N/A",
  ISEVEN: (a: Val[]) => Math.trunc(num(arg(a, 0))) % 2 === 0,
  ISODD: (a: Val[]) => Math.abs(Math.trunc(num(arg(a, 0))) % 2) === 1,
  N: (a: Val[]) => { const v = arg(a, 0); if (typeof v === "number") return v; if (typeof v === "boolean") return v ? 1 : 0; if (isError(v)) throw v; return 0; },
  NA: () => err("#N/A"),
});

/* ---------------- dates (ISO yyyy-mm-dd) ---------------- */
function parseDate(v: Val): Date {
  if (v instanceof Date) return v;
  const s = text(v).trim();
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  const d = m ? new Date(Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!)) : new Date(s);
  if (Number.isNaN(d.getTime())) throw err("#VALUE!");
  return d;
}
const iso = (d: Date): string => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

Object.assign(FUNCS, {
  TODAY: () => iso(new Date()),
  NOW: () => new Date().toLocaleString(),
  DATE: (a: Val[]) => iso(new Date(Date.UTC(num(arg(a, 0)), num(arg(a, 1)) - 1, num(arg(a, 2))))),
  YEAR: (a: Val[]) => parseDate(arg(a, 0)).getUTCFullYear(),
  MONTH: (a: Val[]) => parseDate(arg(a, 0)).getUTCMonth() + 1,
  DAY: (a: Val[]) => parseDate(arg(a, 0)).getUTCDate(),
  WEEKDAY: (a: Val[]) => { const d = parseDate(arg(a, 0)).getUTCDay(); const type = opt(a, 1, 1); return type === 2 ? (d === 0 ? 7 : d) : type === 3 ? (d + 6) % 7 : d + 1; },
  DAYS: (a: Val[]) => Math.round((parseDate(arg(a, 0)).getTime() - parseDate(arg(a, 1)).getTime()) / 86400000),
  EDATE: (a: Val[]) => { const d = parseDate(arg(a, 0)); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + num(arg(a, 1)), d.getUTCDate())); return iso(r); },
  EOMONTH: (a: Val[]) => { const d = parseDate(arg(a, 0)); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + num(arg(a, 1)) + 1, 0)); return iso(r); },
  DATEDIF: (a: Val[]) => {
    const s = parseDate(arg(a, 0)); const e = parseDate(arg(a, 1)); const unit = text(arg(a, 2)).toUpperCase();
    if (e < s) throw err("#NUM!");
    if (unit === "D") return Math.round((e.getTime() - s.getTime()) / 86400000);
    if (unit === "M") return (e.getUTCFullYear() - s.getUTCFullYear()) * 12 + (e.getUTCMonth() - s.getUTCMonth()) - (e.getUTCDate() < s.getUTCDate() ? 1 : 0);
    if (unit === "Y") { let y = e.getUTCFullYear() - s.getUTCFullYear(); if (e.getUTCMonth() < s.getUTCMonth() || (e.getUTCMonth() === s.getUTCMonth() && e.getUTCDate() < s.getUTCDate())) y--; return y; }
    throw err("#NUM!");
  },
});

/* ---------------- lookup ---------------- */
Object.assign(FUNCS, {
  VLOOKUP: (a: Val[]) => {
    const rows = a[1];
    if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw err("#REF!");
    const key = flat([a[0] ?? ""])[0];
    const col = num(flat([a[2] ?? ""])[0] ?? "") - 1;
    const exact = a[3] === undefined ? false : !truthy(a[3]);
    const match = (v: Val) => (typeof key === "number" ? Number(v) === key : String(v).toLowerCase() === text(key ?? "").toLowerCase());
    let hit = (rows as Val[][]).find((r) => match(r[0] ?? ""));
    if (!hit && !exact && typeof key === "number") hit = [...(rows as Val[][])].reverse().find((r) => typeof r[0] === "number" && (r[0] as number) <= key);
    if (!hit) throw err("#N/A");
    if (col < 0 || col >= hit.length) throw err("#REF!");
    return hit[col] ?? "";
  },
  HLOOKUP: (a: Val[]) => {
    const rows = a[1];
    if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw err("#REF!");
    const r = num(flat([a[2] ?? ""])[0] ?? "") - 1;
    const key = text(flat([a[0] ?? ""])[0] ?? "").toLowerCase();
    const i = (rows[0] as Val[]).findIndex((v) => String(v).toLowerCase() === key);
    if (i < 0) throw err("#N/A");
    if (r < 0 || r >= rows.length) throw err("#REF!");
    return (rows as Val[][])[r]![i] ?? "";
  },
  INDEX: (a: Val[]) => {
    const rows: Val[][] = Array.isArray(a[0]) ? (a[0] as Val[][]) : [[a[0] ?? ""]];
    const r = num(flat([a[1] ?? ""])[0] ?? "") - 1;
    const c = a[2] === undefined ? 0 : num(flat([a[2]])[0] ?? "") - 1;
    const v = rows.length === 1 && a[2] === undefined ? rows[0]![r] : rows[r]?.[c];
    if (v === undefined) throw err("#REF!");
    return v;
  },
  MATCH: (a: Val[]) => { const list = flat([a[1] ?? ""]); const key = text(flat([a[0] ?? ""])[0] ?? "").toLowerCase(); const i = list.findIndex((v) => text(v).toLowerCase() === key); if (i < 0) throw err("#N/A"); return i + 1; },
  XLOOKUP: (a: Val[]) => {
    const key = flat([a[0] ?? ""])[0]; const lookup = flat([a[1] ?? ""]); const result = flat([a[2] ?? ""]);
    const kt = typeof key === "number" ? null : text(key ?? "").toLowerCase();
    const i = lookup.findIndex((v) => (kt === null ? Number(v) === key : text(v).toLowerCase() === kt));
    if (i < 0) { if (a[3] !== undefined) return a[3] as Val; throw err("#N/A"); }
    return result[i] ?? "";
  },
});

/** Functions that receive whole ranges rather than a range's first value. */
export const RANGE_FUNCS = new Set<string>([
  "SUM", "PRODUCT", "AVERAGE", "AVERAGEA", "MIN", "MAX", "MEDIAN", "MODE", "COUNT", "COUNTA", "COUNTBLANK",
  "LARGE", "SMALL", "RANK", "STDEV", "STDEVP", "VAR", "VARP", "SUMSQ", "SUMPRODUCT",
  "COUNTIF", "SUMIF", "AVERAGEIF", "COUNTIFS", "SUMIFS", "AVERAGEIFS",
  "CONCAT", "CONCATENATE", "TEXTJOIN", "AND", "OR", "XOR",
  "MATCH", "INDEX", "VLOOKUP", "HLOOKUP", "XLOOKUP", "GCD", "LCM",
]);

/** Every built-in name, including the lazy ones the evaluator handles. */
export const FUNCTION_NAMES = [...Object.keys(FUNCS), "IF", "IFS", "IFERROR", "IFNA", "SWITCH", "CHOOSE"].sort();
