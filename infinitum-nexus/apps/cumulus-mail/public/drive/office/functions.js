/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Headquarters office engine — spreadsheet function library.
 * Pure functions toward Excel / Google Sheets parity. Each takes already-evaluated
 * arguments: range functions (listed in RANGE_FUNCS) receive nested ranges; the rest
 * receive scalars. Lazy functions (IF, IFS, SWITCH, CHOOSE, IFERROR, IFNA) live in the
 * evaluator, not here.
 */
import { err, flat, formatNumber, isError, num, numbers, text, truthy,                       } from "./values.js";

const arg = (a       , i        )      => (a[i] === undefined ? "" : (a[i]       ));
const opt = (a       , i        , d        )         => (a[i] === undefined ? d : num(a[i]       ));
const sorted = (a       )           => numbers(a).sort((x, y) => x - y);

/** Builds a criteria predicate from a value (shared with values.criteria semantics). */
function crit(test     )                         {
  const m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/.exec(text(test));
  const op = m?.[1] || "=";
  const rhs = m?.[2] ?? "";
  const rn = Number(rhs);
  return (v) => {
    if (isError(v)) return false;
    const both = rhs !== "" && !Number.isNaN(rn) && v !== "" && !Number.isNaN(Number(v));
    const x                  = both ? Number(v) : String(v ?? "").toLowerCase();
    const y                  = both ? rn : rhs.toLowerCase();
    return op === "=" ? x === y : op === "<>" ? x !== y : op === "<" ? x < y : op === ">" ? x > y : op === "<=" ? x <= y : x >= y;
  };
}

/** Applies paired (range, criteria) filters and returns the surviving row indices. */
function matchRows(pairs       , start        )           {
  const first = flat([pairs[start] ?? ""]);
  let keep = first.map((_, i) => i);
  for (let p = start; p + 1 < pairs.length; p += 2) {
    const range = flat([pairs[p] ?? ""]);
    const f = crit(pairs[p + 1] ?? "");
    keep = keep.filter((i) => f(range[i] ?? ""));
  }
  return keep;
}

export const FUNCS                                    = {};

/* ---------------- aggregates ---------------- */
Object.assign(FUNCS, {
  SUM: (a       ) => numbers(a).reduce((x, y) => x + y, 0),
  PRODUCT: (a       ) => numbers(a).reduce((x, y) => x * y, 1),
  AVERAGE: (a       ) => { const n = numbers(a); if (!n.length) throw err("#DIV/0!"); return n.reduce((x, y) => x + y, 0) / n.length; },
  AVERAGEA: (a       ) => { const f = flat(a).filter((v) => v !== "" && v != null); if (!f.length) throw err("#DIV/0!"); return f.reduce((x        , v) => x + (typeof v === "number" ? v : typeof v === "boolean" ? (v ? 1 : 0) : 0), 0) / f.length; },
  MIN: (a       ) => { const n = numbers(a); return n.length ? Math.min(...n) : 0; },
  MAX: (a       ) => { const n = numbers(a); return n.length ? Math.max(...n) : 0; },
  MEDIAN: (a       ) => { const n = sorted(a); if (!n.length) throw err("#NUM!"); const m = n.length >> 1; return n.length % 2 ? n[m]  : (n[m - 1]  + n[m] ) / 2; },
  MODE: (a       ) => { const n = numbers(a); const c = new Map                (); let best = NaN, bc = 0; for (const x of n) { const k = (c.get(x) ?? 0) + 1; c.set(x, k); if (k > bc) { bc = k; best = x; } } if (bc < 2) throw err("#N/A"); return best; },
  COUNT: (a       ) => numbers(a).length,
  COUNTA: (a       ) => flat(a).filter((v) => v !== "" && v != null).length,
  COUNTBLANK: (a       ) => flat(a).filter((v) => v === "" || v == null).length,
  LARGE: (a       ) => { const n = numbers([a[0] ?? ""]).sort((x, y) => x - y); const k = num(arg(a, 1)); if (k < 1 || k > n.length) throw err("#NUM!"); return n[n.length - k] ; },
  SMALL: (a       ) => { const n = numbers([a[0] ?? ""]).sort((x, y) => x - y); const k = num(arg(a, 1)); if (k < 1 || k > n.length) throw err("#NUM!"); return n[k - 1] ; },
  RANK: (a       ) => { const x = num(arg(a, 0)); const n = numbers([a[1] ?? ""]); const asc = a[2] !== undefined && truthy(a[2]); const s = [...n].sort((p, q) => (asc ? p - q : q - p)); const i = s.indexOf(x); if (i < 0) throw err("#N/A"); return i + 1; },
  STDEV: (a       ) => Math.sqrt(variance(numbers(a), true)),
  STDEVP: (a       ) => Math.sqrt(variance(numbers(a), false)),
  VAR: (a       ) => variance(numbers(a), true),
  VARP: (a       ) => variance(numbers(a), false),
  SUMSQ: (a       ) => numbers(a).reduce((x, y) => x + y * y, 0),
  SUMPRODUCT: (a       ) => { const cols = a.map((r) => flat([r])); const len = Math.max(0, ...cols.map((c) => c.length)); let total = 0; for (let i = 0; i < len; i++) { let p = 1; for (const c of cols) p *= Number(c[i] ?? 0) || 0; total += p; } return total; },
});

function variance(n          , sample         )         {
  if (n.length < (sample ? 2 : 1)) throw err("#DIV/0!");
  const mean = n.reduce((x, y) => x + y, 0) / n.length;
  const ss = n.reduce((x, y) => x + (y - mean) ** 2, 0);
  return ss / (n.length - (sample ? 1 : 0));
}

/* ---------------- conditional aggregates ---------------- */
Object.assign(FUNCS, {
  COUNTIF: (a       ) => { const f = crit(flat([a[1] ?? ""])[0] ?? ""); return flat([a[0] ?? ""]).filter(f).length; },
  SUMIF: (a       ) => { const range = flat([a[0] ?? ""]); const sums = a[2] !== undefined ? flat([a[2]]) : range; const f = crit(flat([a[1] ?? ""])[0] ?? ""); return range.reduce((t, v, i) => (f(v) ? t + (Number(sums[i]) || 0) : t), 0); },
  AVERAGEIF: (a       ) => { const range = flat([a[0] ?? ""]); const vals = a[2] !== undefined ? flat([a[2]]) : range; const f = crit(flat([a[1] ?? ""])[0] ?? ""); const hit = range.map((v, i) => (f(v) ? Number(vals[i]) : NaN)).filter((n) => !Number.isNaN(n)); if (!hit.length) throw err("#DIV/0!"); return hit.reduce((x, y) => x + y, 0) / hit.length; },
  COUNTIFS: (a       ) => matchRows(a, 0).length,
  SUMIFS: (a       ) => { const sum = flat([a[0] ?? ""]); return matchRows(a, 1).reduce((t, i) => t + (Number(sum[i]) || 0), 0); },
  AVERAGEIFS: (a       ) => { const sum = flat([a[0] ?? ""]); const rows = matchRows(a, 1); if (!rows.length) throw err("#DIV/0!"); return rows.reduce((t, i) => t + (Number(sum[i]) || 0), 0) / rows.length; },
});

/* ---------------- math + trig ---------------- */
Object.assign(FUNCS, {
  ABS: (a       ) => Math.abs(num(arg(a, 0))),
  SIGN: (a       ) => Math.sign(num(arg(a, 0))),
  ROUND: (a       ) => { const f = 10 ** opt(a, 1, 0); return Math.round(num(arg(a, 0)) * f) / f; },
  ROUNDUP: (a       ) => { const f = 10 ** opt(a, 1, 0); const x = num(arg(a, 0)); return (x < 0 ? -Math.ceil(-x * f) : Math.ceil(x * f)) / f; },
  ROUNDDOWN: (a       ) => { const f = 10 ** opt(a, 1, 0); return Math.trunc(num(arg(a, 0)) * f) / f; },
  CEILING: (a       ) => { const s = opt(a, 1, 1); if (s === 0) return 0; return Math.ceil(num(arg(a, 0)) / s) * s; },
  FLOOR: (a       ) => { const s = opt(a, 1, 1); if (s === 0) return 0; return Math.floor(num(arg(a, 0)) / s) * s; },
  TRUNC: (a       ) => { const f = 10 ** opt(a, 1, 0); return Math.trunc(num(arg(a, 0)) * f) / f; },
  INT: (a       ) => Math.floor(num(arg(a, 0))),
  MOD: (a       ) => { const d = num(arg(a, 1)); if (d === 0) throw err("#DIV/0!"); const x = num(arg(a, 0)); return x - d * Math.floor(x / d); },
  QUOTIENT: (a       ) => { const d = num(arg(a, 1)); if (d === 0) throw err("#DIV/0!"); return Math.trunc(num(arg(a, 0)) / d); },
  POWER: (a       ) => num(arg(a, 0)) ** num(arg(a, 1)),
  SQRT: (a       ) => { const x = num(arg(a, 0)); if (x < 0) throw err("#NUM!"); return Math.sqrt(x); },
  EXP: (a       ) => Math.exp(num(arg(a, 0))),
  LN: (a       ) => { const x = num(arg(a, 0)); if (x <= 0) throw err("#NUM!"); return Math.log(x); },
  LOG: (a       ) => { const x = num(arg(a, 0)); const b = opt(a, 1, 10); if (x <= 0 || b <= 0) throw err("#NUM!"); return Math.log(x) / Math.log(b); },
  LOG10: (a       ) => { const x = num(arg(a, 0)); if (x <= 0) throw err("#NUM!"); return Math.log10(x); },
  GCD: (a       ) => numbers(a).map((n) => Math.abs(Math.trunc(n))).reduce((x, y) => { while (y) { [x, y] = [y, x % y]; } return x; }, 0),
  LCM: (a       ) => numbers(a).map((n) => Math.abs(Math.trunc(n))).reduce((x, y) => { if (x === 0 || y === 0) return 0; let p = x, q = y; while (q) { [p, q] = [q, p % q]; } return (x / p) * y; }, 1),
  PI: () => Math.PI,
  RAND: () => Math.random(),
  RANDBETWEEN: (a       ) => { const lo = Math.ceil(num(arg(a, 0))); const hi = Math.floor(num(arg(a, 1))); return lo + Math.floor(Math.random() * (hi - lo + 1)); },
  SIN: (a       ) => Math.sin(num(arg(a, 0))), COS: (a       ) => Math.cos(num(arg(a, 0))), TAN: (a       ) => Math.tan(num(arg(a, 0))),
  ASIN: (a       ) => Math.asin(num(arg(a, 0))), ACOS: (a       ) => Math.acos(num(arg(a, 0))), ATAN: (a       ) => Math.atan(num(arg(a, 0))),
  ATAN2: (a       ) => Math.atan2(num(arg(a, 1)), num(arg(a, 0))),
  DEGREES: (a       ) => (num(arg(a, 0)) * 180) / Math.PI,
  RADIANS: (a       ) => (num(arg(a, 0)) * Math.PI) / 180,
});

/* ---------------- logical ---------------- */
Object.assign(FUNCS, {
  AND: (a       ) => flat(a).every((v) => truthy(v)),
  OR: (a       ) => flat(a).some((v) => truthy(v)),
  XOR: (a       ) => flat(a).reduce((acc, v) => acc !== truthy(v), false),
  NOT: (a       ) => !truthy(arg(a, 0)),
  TRUE: () => true,
  FALSE: () => false,
});

/* ---------------- text ---------------- */
Object.assign(FUNCS, {
  CONCAT: (a       ) => flat(a).map(text).join(""),
  CONCATENATE: (a       ) => flat(a).map(text).join(""),
  TEXTJOIN: (a       ) => { const sep = text(arg(a, 0)); const skip = truthy(flat([a[1] ?? ""])[0] ?? false); return flat(a.slice(2)).map(text).filter((s) => !skip || s !== "").join(sep); },
  LEN: (a       ) => text(arg(a, 0)).length,
  UPPER: (a       ) => text(arg(a, 0)).toUpperCase(),
  LOWER: (a       ) => text(arg(a, 0)).toLowerCase(),
  PROPER: (a       ) => text(arg(a, 0)).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()),
  TRIM: (a       ) => text(arg(a, 0)).trim().replace(/\s+/g, " "),
  CLEAN: (a       ) => text(arg(a, 0)).replace(/[\x00-\x1f]/g, ""),
  LEFT: (a       ) => text(arg(a, 0)).slice(0, opt(a, 1, 1)),
  RIGHT: (a       ) => { const s = text(arg(a, 0)); const n = opt(a, 1, 1); return n ? s.slice(-n) : ""; },
  MID: (a       ) => text(arg(a, 0)).substr(num(arg(a, 1)) - 1, num(arg(a, 2))),
  REPT: (a       ) => { const n = num(arg(a, 1)); if (n < 0) throw err("#VALUE!"); return text(arg(a, 0)).repeat(n); },
  REPLACE: (a       ) => { const s = text(arg(a, 0)); const start = num(arg(a, 1)) - 1; const len = num(arg(a, 2)); return s.slice(0, start) + text(arg(a, 3)) + s.slice(start + len); },
  SUBSTITUTE: (a       ) => text(arg(a, 0)).split(text(arg(a, 1))).join(text(arg(a, 2))),
  FIND: (a       ) => { const i = text(arg(a, 1)).indexOf(text(arg(a, 0)), opt(a, 2, 1) - 1); if (i < 0) throw err("#VALUE!"); return i + 1; },
  SEARCH: (a       ) => { const i = text(arg(a, 1)).toLowerCase().indexOf(text(arg(a, 0)).toLowerCase(), opt(a, 2, 1) - 1); if (i < 0) throw err("#VALUE!"); return i + 1; },
  EXACT: (a       ) => text(arg(a, 0)) === text(arg(a, 1)),
  CHAR: (a       ) => String.fromCharCode(num(arg(a, 0))),
  CODE: (a       ) => { const s = text(arg(a, 0)); if (!s) throw err("#VALUE!"); return s.charCodeAt(0); },
  VALUE: (a       ) => num(arg(a, 0)),
  T: (a       ) => (typeof arg(a, 0) === "string" ? (arg(a, 0)          ) : ""),
  TEXT: (a       ) => {
    const v = num(arg(a, 0)); const f = text(arg(a, 1));
    if (/^0%$|^0\.0+%$/.test(f)) { const dp = (f.replace(/[0%]/g, (c) => (c === "." ? "." : "")).length); const d = f.includes(".") ? f.split(".")[1] .replace("%", "").length : 0; return `${(v * 100).toFixed(d)}%`; }
    const m = /^0(\.0+)?$/.exec(f); if (m) return v.toFixed(m[1] ? m[1].length - 1 : 0);
    if (f === "0,000" || f === "#,##0") return Math.round(v).toLocaleString("en-US");
    return formatNumber(v);
  },
});

/* ---------------- info ---------------- */
Object.assign(FUNCS, {
  ISBLANK: (a       ) => arg(a, 0) === "" || a[0] == null,
  ISNUMBER: (a       ) => typeof arg(a, 0) === "number",
  ISTEXT: (a       ) => typeof arg(a, 0) === "string" && arg(a, 0) !== "",
  ISNONTEXT: (a       ) => !(typeof arg(a, 0) === "string" && arg(a, 0) !== ""),
  ISLOGICAL: (a       ) => typeof arg(a, 0) === "boolean",
  ISERROR: (a       ) => isError(a[0]),
  ISERR: (a       ) => isError(a[0]) && (a[0]                                      ).code !== "#N/A",
  ISNA: (a       ) => isError(a[0]) && (a[0]                                      ).code === "#N/A",
  ISEVEN: (a       ) => Math.trunc(num(arg(a, 0))) % 2 === 0,
  ISODD: (a       ) => Math.abs(Math.trunc(num(arg(a, 0))) % 2) === 1,
  N: (a       ) => { const v = arg(a, 0); if (typeof v === "number") return v; if (typeof v === "boolean") return v ? 1 : 0; if (isError(v)) throw v; return 0; },
  NA: () => err("#N/A"),
});

/* ---------------- dates (ISO yyyy-mm-dd) ---------------- */
function parseDate(v     )       {
  if (v instanceof Date) return v;
  const s = text(v).trim();
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  const d = m ? new Date(Date.UTC(+m[1] , +m[2]  - 1, +m[3] )) : new Date(s);
  if (Number.isNaN(d.getTime())) throw err("#VALUE!");
  return d;
}
const iso = (d      )         => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;

Object.assign(FUNCS, {
  TODAY: () => iso(new Date()),
  NOW: () => new Date().toLocaleString(),
  DATE: (a       ) => iso(new Date(Date.UTC(num(arg(a, 0)), num(arg(a, 1)) - 1, num(arg(a, 2))))),
  YEAR: (a       ) => parseDate(arg(a, 0)).getUTCFullYear(),
  MONTH: (a       ) => parseDate(arg(a, 0)).getUTCMonth() + 1,
  DAY: (a       ) => parseDate(arg(a, 0)).getUTCDate(),
  WEEKDAY: (a       ) => { const d = parseDate(arg(a, 0)).getUTCDay(); const type = opt(a, 1, 1); return type === 2 ? (d === 0 ? 7 : d) : type === 3 ? (d + 6) % 7 : d + 1; },
  DAYS: (a       ) => Math.round((parseDate(arg(a, 0)).getTime() - parseDate(arg(a, 1)).getTime()) / 86400000),
  EDATE: (a       ) => { const d = parseDate(arg(a, 0)); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + num(arg(a, 1)), d.getUTCDate())); return iso(r); },
  EOMONTH: (a       ) => { const d = parseDate(arg(a, 0)); const r = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + num(arg(a, 1)) + 1, 0)); return iso(r); },
  DATEDIF: (a       ) => {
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
  VLOOKUP: (a       ) => {
    const rows = a[1];
    if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw err("#REF!");
    const key = flat([a[0] ?? ""])[0];
    const col = num(flat([a[2] ?? ""])[0] ?? "") - 1;
    const exact = a[3] === undefined ? false : !truthy(a[3]);
    const match = (v     ) => (typeof key === "number" ? Number(v) === key : String(v).toLowerCase() === text(key ?? "").toLowerCase());
    let hit = (rows           ).find((r) => match(r[0] ?? ""));
    if (!hit && !exact && typeof key === "number") hit = [...(rows           )].reverse().find((r) => typeof r[0] === "number" && (r[0]          ) <= key);
    if (!hit) throw err("#N/A");
    if (col < 0 || col >= hit.length) throw err("#REF!");
    return hit[col] ?? "";
  },
  HLOOKUP: (a       ) => {
    const rows = a[1];
    if (!Array.isArray(rows) || !Array.isArray(rows[0])) throw err("#REF!");
    const r = num(flat([a[2] ?? ""])[0] ?? "") - 1;
    const key = text(flat([a[0] ?? ""])[0] ?? "").toLowerCase();
    const i = (rows[0]         ).findIndex((v) => String(v).toLowerCase() === key);
    if (i < 0) throw err("#N/A");
    if (r < 0 || r >= rows.length) throw err("#REF!");
    return (rows           )[r] [i] ?? "";
  },
  INDEX: (a       ) => {
    const rows          = Array.isArray(a[0]) ? (a[0]           ) : [[a[0] ?? ""]];
    const r = num(flat([a[1] ?? ""])[0] ?? "") - 1;
    const c = a[2] === undefined ? 0 : num(flat([a[2]])[0] ?? "") - 1;
    const v = rows.length === 1 && a[2] === undefined ? rows[0] [r] : rows[r]?.[c];
    if (v === undefined) throw err("#REF!");
    return v;
  },
  MATCH: (a       ) => { const list = flat([a[1] ?? ""]); const key = text(flat([a[0] ?? ""])[0] ?? "").toLowerCase(); const i = list.findIndex((v) => text(v).toLowerCase() === key); if (i < 0) throw err("#N/A"); return i + 1; },
  XLOOKUP: (a       ) => {
    const key = flat([a[0] ?? ""])[0]; const lookup = flat([a[1] ?? ""]); const result = flat([a[2] ?? ""]);
    const kt = typeof key === "number" ? null : text(key ?? "").toLowerCase();
    const i = lookup.findIndex((v) => (kt === null ? Number(v) === key : text(v).toLowerCase() === kt));
    if (i < 0) { if (a[3] !== undefined) return a[3]       ; throw err("#N/A"); }
    return result[i] ?? "";
  },
});

/** Functions that receive whole ranges rather than a range's first value. */
export const RANGE_FUNCS = new Set        ([
  "SUM", "PRODUCT", "AVERAGE", "AVERAGEA", "MIN", "MAX", "MEDIAN", "MODE", "COUNT", "COUNTA", "COUNTBLANK",
  "LARGE", "SMALL", "RANK", "STDEV", "STDEVP", "VAR", "VARP", "SUMSQ", "SUMPRODUCT",
  "COUNTIF", "SUMIF", "AVERAGEIF", "COUNTIFS", "SUMIFS", "AVERAGEIFS",
  "CONCAT", "CONCATENATE", "TEXTJOIN", "AND", "OR", "XOR",
  "MATCH", "INDEX", "VLOOKUP", "HLOOKUP", "XLOOKUP", "GCD", "LCM",
]);

/** Every built-in name, including the lazy ones the evaluator handles. */
export const FUNCTION_NAMES = [...Object.keys(FUNCS), "IF", "IFS", "IFERROR", "IFNA", "SWITCH", "CHOOSE"].sort();
