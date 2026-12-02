/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Headquarters office engine — spreadsheet formula evaluator.
 * Cells hold raw text; text starting with "=" is a formula. Supports + - * / ^ & and the
 * comparisons = <> < > <= >=, parentheses, A1 refs, A1:B9 ranges, Sheet2!A1 refs, and the
 * functions in functions.ts. Errors surface as #DIV/0!, #REF!, #NAME?, #VALUE!, #CIRC!, #N/A.
 */
import { FUNCS, RANGE_FUNCS } from "./functions.js";
import { err, flat, formatNumber, isError, num, text, truthy,                       } from "./values.js";

export { FUNCTION_NAMES } from "./functions.js";
export { FormulaError, isError } from "./values.js";

export const colName = (i        )         => { let s = ""; for (i += 1; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
export const colIndex = (name        )         => [...name].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
export const parseRef = (ref        )                                      => { const m = /^([A-Z]{1,3})([1-9][0-9]{0,5})$/.exec(ref); return m ? { col: colIndex(m[1] ), row: Number(m[2]) - 1 } : null; };
export const refName = (col        , row        )         => `${colName(col)}${row + 1}`;

            
                                            
                             
                                           
                            
                           
                                 

           
                           
                                       
                                           
                                                            
                                              
                                              

/* ---------------- tokenizer ---------------- */

function tokenize(src        )          {
  const out          = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i] ;
    if (/\s/.test(c)) { i++; continue; }
    if (c === "#") {
      const m = /^#(REF!|DIV\/0!|NAME\?|VALUE!|NUM!|N\/A|CIRC!|NULL!)/.exec(src.slice(i));
      if (!m) throw err("#NAME?");
      out.push({ t: "err", v: m[0] });
      i += m[0].length; continue;
    }
    if (/[0-9.]/.test(c)) {
      const m = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?%?/.exec(src.slice(i));
      if (!m) throw err("#VALUE!");
      const t = m[0];
      out.push({ t: "num", v: t.endsWith("%") ? Number(t.slice(0, -1)) / 100 : Number(t) });
      i += t.length; continue;
    }
    if (c === '"') {
      let j = i + 1, s = "";
      for (; j < src.length; j++) {
        if (src[j] === '"') { if (src[j + 1] === '"') { s += '"'; j++; continue; } break; }
        s += src[j];
      }
      if (j >= src.length) throw err("#VALUE!");
      out.push({ t: "str", v: s }); i = j + 1; continue;
    }
    const word = /^(?:'([^']+)'|([A-Za-z_][A-Za-z0-9_]*))!\$?([A-Za-z]{1,3})\$?([0-9]{1,6})|^\$?([A-Za-z]{1,3})\$?([0-9]{1,6})(?![A-Za-z0-9_(])|^[A-Za-z_][A-Za-z0-9_.]*/.exec(src.slice(i));
    if (word) {
      if (word[3]) out.push({ t: "ref", sheet: word[1] ?? word[2], v: `${word[3].toUpperCase()}${word[4]}` });
      else if (word[5]) out.push({ t: "ref", v: `${word[5].toUpperCase()}${word[6]}` });
      else {
        const w = word[0].toUpperCase();
        if (w === "TRUE" || w === "FALSE") out.push({ t: "bool", v: w === "TRUE" });
        else out.push({ t: "name", v: w });
      }
      i += word[0].length; continue;
    }
    const two = src.slice(i, i + 2);
    if (["<=", ">=", "<>"].includes(two)) { out.push({ t: "op", v: two }); i += 2; continue; }
    if ("+-*/^&=<>(),:;".includes(c)) { out.push({ t: c === "," || c === ";" ? "," : "op", v: c }); i++; continue; }
    throw err("#NAME?");
  }
  return out;
}

/* ---------------- parser (precedence climbing) ---------------- */

const BIN                         = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };

function parse(tokens         )       {
  let p = 0;
  const peek = ()                    => tokens[p];
  const take = ()                    => tokens[p++];
  const expect = (v        )       => { const t = take(); if (!t || t.v !== v) throw err("#VALUE!"); };
  function primary()       {
    const t = take();
    if (!t) throw err("#VALUE!");
    if (t.t === "num" || t.t === "str" || t.t === "bool") return { k: "lit", v: t.v };
    if (t.t === "err") return { k: "lit", v: err(t.v) };
    if (t.t === "op" && (t.v === "-" || t.v === "+")) return { k: "neg", sign: t.v, e: expr(5) };
    if (t.t === "op" && t.v === "(") { const e = expr(0); expect(")"); return e; }
    if (t.t === "ref") {
      if (peek()?.v === ":") {
        take();
        const end = take();
        if (!end || end.t !== "ref") throw err("#REF!");
        return { k: "range", sheet: t.sheet, from: t.v, to: end.v };
      }
      return { k: "ref", sheet: t.sheet, v: t.v };
    }
    if (t.t === "name") {
      if (peek()?.v !== "(") throw err("#NAME?");
      take();
      const args         = [];
      if (peek()?.v !== ")") {
        for (;;) { args.push(expr(0)); if (peek()?.t === ",") { take(); continue; } break; }
      }
      expect(")");
      return { k: "call", name: t.v, args };
    }
    throw err("#VALUE!");
  }
  function expr(min        )       {
    let left = primary();
    for (;;) {
      const t = peek();
      if (!t || t.t !== "op" || !(t.v in BIN)) break;
      const prec = BIN[t.v] ;
      if (prec < min) break;
      take();
      const right = expr(t.v === "^" ? prec : prec + 1);
      left = { k: "bin", op: t.v, a: left, b: right };
    }
    return left;
  }
  const tree = expr(0);
  if (p < tokens.length) throw err("#VALUE!");
  return tree;
}

/* ---------------- workbook evaluation ---------------- */

/** Raw text of a cell, from a plain string or a { v, s } formatted cell. */
export const rawOf = (cell         )         =>
  cell == null ? "" : typeof cell === "string" ? cell : String((cell                   ).v ?? "");

/** Turns literal cell text into a value: numbers become numbers, TRUE/FALSE become booleans. */
export function literal(raw        )         {
  const t = raw.trim();
  if (t === "") return "";
  if (/^-?(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(t)) return Number(t.replace(/,/g, ""));
  if (/^-?\d*\.\d+$/.test(t) || /^-?\d+(\.\d+)?[eE][+-]?\d+$/.test(t)) return Number(t);
  if (/^-?\d+(\.\d+)?%$/.test(t)) return Number(t.slice(0, -1)) / 100;
  if (/^(true|false)$/i.test(t)) return /^true$/i.test(t);
  return raw;
}

                        
               
                                                             
 

/**
 * Evaluates cells on demand, with caching and cycle detection.
 * Returns a `value(sheetIndex, ref)` reader.
 */
export function workbook(sheets         )                                              {
  const cache = new Map             ();
  const busy = new Set        ();
  const sheetIndex = (name        )         => sheets.findIndex((s) => s.name.toLowerCase() === String(name).toLowerCase());

  function value(si        , ref        )      {
    const key = `${si}!${ref}`;
    if (cache.has(key)) return cache.get(key) ;
    if (busy.has(key)) return err("#CIRC!");
    const raw = rawOf(sheets[si]?.cells?.[ref]);
    let out     ;
    if (!raw.startsWith("=") || raw.length === 1) out = literal(raw);
    else {
      busy.add(key);
      try {
        out = run(parse(tokenize(raw.slice(1))), si);
        if (Array.isArray(out)) out = flat(out)[0] ?? "";
        if (typeof out === "number" && !Number.isFinite(out)) out = err("#NUM!");
      } catch (e) {
        out = isError(e) ? e : err("#VALUE!");
      } finally {
        busy.delete(key);
      }
    }
    cache.set(key, out);
    return out;
  }

  const target = (si        , sheet         )         => {
    if (sheet === undefined) return si;
    const t = sheetIndex(sheet);
    if (t < 0) throw err("#REF!");
    return t;
  };

  function range(si        , node                               )          {
    const t = target(si, node.sheet);
    const a = parseRef(node.from), b = parseRef(node.to);
    if (!a || !b) throw err("#REF!");
    if ((Math.abs(a.row - b.row) + 1) * (Math.abs(a.col - b.col) + 1) > 200000) throw err("#REF!");
    const rows          = [];
    for (let r = Math.min(a.row, b.row); r <= Math.max(a.row, b.row); r++) {
      const row        = [];
      for (let c = Math.min(a.col, b.col); c <= Math.max(a.col, b.col); c++) {
        const v = value(t, refName(c, r));
        if (isError(v)) throw v;
        row.push(v);
      }
      rows.push(row);
    }
    return rows;
  }

  const scalar = (v     )         => (Array.isArray(v) ? (flat(v)[0] ?? "") : v);

  function run(node      , si        )      {
    switch (node.k) {
      case "lit": return node.v;
      case "neg": { const v = num(scalar(run(node.e, si))); return node.sign === "-" ? -v : v; }
      case "ref": {
        if (!parseRef(node.v)) throw err("#REF!");
        const v = value(target(si, node.sheet), node.v);
        if (isError(v)) throw v;
        return v;
      }
      case "range": return range(si, node);
      case "bin": {
        const a = scalar(run(node.a, si)), b = scalar(run(node.b, si));
        switch (node.op) {
          case "+": return num(a) + num(b);
          case "-": return num(a) - num(b);
          case "*": return num(a) * num(b);
          case "/": { const d = num(b); if (d === 0) throw err("#DIV/0!"); return num(a) / d; }
          case "^": return num(a) ** num(b);
          case "&": return text(a) + text(b);
          default: {
            const both = typeof a === "number" && typeof b === "number";
            const x                  = both ? (a          ) : text(a).toLowerCase();
            const y                  = both ? (b          ) : text(b).toLowerCase();
            return node.op === "=" ? x === y : node.op === "<>" ? x !== y : node.op === "<" ? x < y : node.op === ">" ? x > y : node.op === "<=" ? x <= y : x >= y;
          }
        }
      }
      case "call": {
        const name = node.name;
        // Lazy functions: only the branch taken is evaluated.
        if (name === "IFERROR" || name === "IFNA") {
          try { const v = scalar(run(node.args[0] , si)); if (name === "IFNA" && isError(v) && v.code === "#N/A") return node.args[1] ? scalar(run(node.args[1], si)) : ""; if (name === "IFERROR" && isError(v)) return node.args[1] ? scalar(run(node.args[1], si)) : ""; return v; }
          catch (e) { if (isError(e)) return node.args[1] ? scalar(run(node.args[1], si)) : ""; throw e; }
        }
        if (name === "IF") {
          return truthy(scalar(run(node.args[0] , si))) ? (node.args[1] ? scalar(run(node.args[1], si)) : true) : (node.args[2] ? scalar(run(node.args[2], si)) : false);
        }
        if (name === "IFS") {
          for (let i = 0; i + 1 < node.args.length; i += 2) if (truthy(scalar(run(node.args[i] , si)))) return scalar(run(node.args[i + 1] , si));
          return err("#N/A");
        }
        if (name === "SWITCH") {
          const subject = scalar(run(node.args[0] , si));
          const st = text(subject).toLowerCase();
          let i = 1;
          for (; i + 1 < node.args.length; i += 2) if (text(scalar(run(node.args[i] , si))).toLowerCase() === st) return scalar(run(node.args[i + 1] , si));
          return i < node.args.length ? scalar(run(node.args[i] , si)) : err("#N/A");
        }
        if (name === "CHOOSE") {
          const idx = num(scalar(run(node.args[0] , si)));
          const pick = node.args[idx];
          if (!pick) throw err("#VALUE!");
          return scalar(run(pick, si));
        }
        const f = FUNCS[name];
        if (!f) throw err("#NAME?");
        const args = node.args.map((a) => { const v = run(a, si); return RANGE_FUNCS.has(name) ? v : scalar(v); });
        return f(args);
      }
    }
  }

  return { value };
}

/* ---------------- presentation + sheet utilities ---------------- */

/** What a cell shows: formatted number, text, TRUE/FALSE or an error code. */
export function display(v     , fmt         )         {
  if (isError(v)) return v.code;
  if (Array.isArray(v)) return display(flat(v)[0] ?? "", fmt);
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") {
    if (fmt === "pct") return `${formatNumber(Math.round(v * 10000) / 100)}%`;
    if (fmt === "money") return v.toLocaleString("en-US", { style: "currency", currency: "USD" });
    if (fmt === "num2") return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return formatNumber(v);
  }
  return String(v ?? "");
}

/** Moves the references in a formula by (dc, dr), for copy and fill. $-anchored parts stay put. */
export function shiftFormula(raw        , dc        , dr        )         {
  if (!raw.startsWith("=")) return raw;
  return raw.replace(/("[^"]*")|(\$?)([A-Z]{1,3})(\$?)([0-9]{1,6})(?![A-Za-z0-9_(])/g, (m, str, c$, col, r$, row) => {
    if (str) return str;
    const ci = c$ ? colIndex(col) : colIndex(col) + dc;
    const ri = r$ ? Number(row) - 1 : Number(row) - 1 + dr;
    if (ci < 0 || ri < 0) return "#REF!";
    return `${c$}${colName(ci)}${r$}${ri + 1}`;
  });
}

/** CSV out (RFC 4180). */
export function toCSV(rows             )         {
  return rows
    .map((r) => r.map((v) => { const s = String(v ?? ""); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(","))
    .join("\r\n");
}

/** CSV in (RFC 4180). */
export function fromCSV(input        )             {
  const rows             = [];
  let row           = [], cell = "", q = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i] ;
    if (q) {
      if (c === '"') { if (input[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && input[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
