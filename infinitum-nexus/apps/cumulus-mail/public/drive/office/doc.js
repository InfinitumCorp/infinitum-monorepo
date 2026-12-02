/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Dox document export helpers. Pure, DOM-free string transforms so they run
 * on the server and in tests. Input is the sanitized rich-text HTML Dox stores.
 */

const ENTITIES                         = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const decode = (s        )         =>
  s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m] ?? m).replace(/&#(\d+);/g, (_m, d) => String.fromCodePoint(Number(d)));

/** Collapses runs of blank lines to at most one, trims trailing spaces. */
const tidy = (s        )         => s.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");

/** Plain text from rich-text HTML: block tags become line breaks, list items get bullets. */
export function htmlToText(html        )         {
  let s = html;
  s = s.replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "");
  s = s.replace(/<\s*br\s*\/?>/gi, "\n");
  s = s.replace(/<\s*li[^>]*>/gi, "\n• ");
  s = s.replace(/<\s*\/\s*(p|div|h[1-6]|li|tr|blockquote|pre|ul|ol|table)\s*>/gi, "\n");
  s = s.replace(/<\s*(td|th)[^>]*>/gi, "\t");
  s = s.replace(/<[^>]+>/g, "");
  return tidy(decode(s).replace(/\t\n/g, "\n"));
}

/** Markdown from rich-text HTML. Handles headings, emphasis, links, lists, quotes, code, rules. */
export function htmlToMarkdown(html        )         {
  let s = html;
  s = s.replace(/<\s*(script|style)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, "");
  s = s.replace(/<\s*br\s*\/?>/gi, "\n");
  s = s.replace(/<\s*hr\s*\/?>/gi, "\n---\n");
  for (let h = 1; h <= 6; h++) {
    const hashes = "#".repeat(h);
    s = s.replace(new RegExp(`<\\s*h${h}[^>]*>([\\s\\S]*?)<\\/\\s*h${h}\\s*>`, "gi"), (_m, inner        ) => `\n\n${hashes} ${inner.trim()}\n\n`);
  }
  s = s.replace(/<\s*(b|strong)\s*[^>]*>([\s\S]*?)<\/\s*\1\s*>/gi, (_m, _t, inner        ) => `**${inner}**`);
  s = s.replace(/<\s*(i|em)\s*[^>]*>([\s\S]*?)<\/\s*\1\s*>/gi, (_m, _t, inner        ) => `*${inner}*`);
  s = s.replace(/<\s*code\s*[^>]*>([\s\S]*?)<\/\s*code\s*>/gi, (_m, inner        ) => `\`${inner}\``);
  s = s.replace(/<\s*pre\s*[^>]*>([\s\S]*?)<\/\s*pre\s*>/gi, (_m, inner        ) => `\n\n\`\`\`\n${decode(inner.replace(/<[^>]+>/g, ""))}\n\`\`\`\n\n`);
  s = s.replace(/<\s*a[^>]*href\s*=\s*"([^"]*)"[^>]*>([\s\S]*?)<\/\s*a\s*>/gi, (_m, href        , inner        ) => `[${inner.replace(/<[^>]+>/g, "")}](${href})`);
  s = s.replace(/<\s*blockquote[^>]*>([\s\S]*?)<\/\s*blockquote\s*>/gi, (_m, inner        ) => `\n\n> ${inner.replace(/<[^>]+>/g, "").trim().replace(/\n/g, "\n> ")}\n\n`);
  // Ordered vs unordered list items.
  s = s.replace(/<\s*ol[^>]*>([\s\S]*?)<\/\s*ol\s*>/gi, (_m, inner        ) => {
    let n = 0;
    return "\n" + inner.replace(/<\s*li[^>]*>([\s\S]*?)<\/\s*li\s*>/gi, (_x, li        ) => `${++n}. ${li.replace(/<[^>]+>/g, "").trim()}\n`) + "\n";
  });
  s = s.replace(/<\s*li[^>]*>([\s\S]*?)<\/\s*li\s*>/gi, (_m, li        ) => `- ${li.replace(/<[^>]+>/g, "").trim()}\n`);
  s = s.replace(/<\s*\/\s*(p|div)\s*>/gi, "\n\n");
  s = s.replace(/<[^>]+>/g, "");
  return tidy(decode(s));
}

/* ---------------- document stats + outline (Cumulus://Dox) ---------------- */

/** Number of words in a rich-text document. */
export function wordCount(html        )         {
  const text = htmlToText(html);
  const m = text.match(/\S+/g);
  return m ? m.length : 0;
}

/** Characters (no HTML), optionally excluding whitespace. */
export function charCount(html        , includeSpaces = true)         {
  const t = htmlToText(html);
  return includeSpaces ? t.length : t.replace(/\s/g, "").length;
}

/** Estimated reading time in minutes (default 200 wpm, always at least 1 for non-empty). */
export function readingTimeMinutes(html        , wpm = 200)         {
  const words = wordCount(html);
  if (!words) return 0;
  return Math.max(1, Math.round(words / wpm));
}

                          
                
               
                                             
             
 

/** Extracts the heading outline (H1–H6) for a table of contents. */
export function outline(html        )            {
  const out            = [];
  const re = /<\s*h([1-6])[^>]*>([\s\S]*?)<\/\s*h\1\s*>/gi;
  const seen = new Map                ();
  let m                        ;
  while ((m = re.exec(html))) {
    const text = decode(m[2] .replace(/<[^>]+>/g, "")).trim();
    if (!text) continue;
    let id = text.toLowerCase().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "") || "section";
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (n) id = `${id}-${n}`;
    out.push({ level: Number(m[1]), text, id });
  }
  return out;
}
