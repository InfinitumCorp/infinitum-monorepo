import assert from "node:assert/strict";
import { test } from "node:test";
import { charCount, htmlToMarkdown, htmlToText, outline, readingTimeMinutes, wordCount } from "./doc.ts";

test("htmlToText strips tags and keeps structure", () => {
  const t = htmlToText("<h1>Title</h1><p>Hello <b>world</b></p><ul><li>one</li><li>two</li></ul>");
  assert.match(t, /Title/);
  assert.match(t, /Hello world/);
  assert.match(t, /• one/);
  assert.match(t, /• two/);
});

test("htmlToText decodes entities and drops scripts", () => {
  assert.equal(htmlToText("<p>a &amp; b &lt;c&gt;</p>"), "a & b <c>");
  assert.equal(htmlToText("<p>ok</p><script>alert(1)</script>"), "ok");
});

test("htmlToMarkdown converts headings, emphasis, links", () => {
  const md = htmlToMarkdown('<h2>Heading</h2><p>Some <strong>bold</strong> and <em>italic</em> and a <a href="https://x.com">link</a>.</p>');
  assert.match(md, /## Heading/);
  assert.match(md, /\*\*bold\*\*/);
  assert.match(md, /\*italic\*/);
  assert.match(md, /\[link\]\(https:\/\/x\.com\)/);
});

test("htmlToMarkdown converts lists", () => {
  const ul = htmlToMarkdown("<ul><li>a</li><li>b</li></ul>");
  assert.match(ul, /- a/);
  assert.match(ul, /- b/);
  const ol = htmlToMarkdown("<ol><li>first</li><li>second</li></ol>");
  assert.match(ol, /1\. first/);
  assert.match(ol, /2\. second/);
});

test("htmlToMarkdown handles code and blockquote", () => {
  assert.match(htmlToMarkdown("<p>use <code>x=1</code></p>"), /`x=1`/);
  assert.match(htmlToMarkdown("<blockquote>quoted</blockquote>"), /^> quoted/m);
  assert.match(htmlToMarkdown("<hr>"), /---/);
});

test("wordCount / charCount / readingTime", () => {
  const html = "<h1>Title</h1><p>one two three four five</p>";
  assert.equal(wordCount(html), 6); // "Title" + 5 words
  assert.ok(charCount(html) > charCount(html, false));
  assert.equal(readingTimeMinutes("<p></p>"), 0);
  assert.equal(readingTimeMinutes("<p>" + "word ".repeat(400) + "</p>"), 2);
});

test("outline builds a TOC with unique slugs", () => {
  const o = outline("<h1>Intro</h1><h2>Part One</h2><h2>Part One</h2><h3>Sub</h3>");
  assert.deepEqual(o.map((h) => [h.level, h.text, h.id]), [
    [1, "Intro", "intro"],
    [2, "Part One", "part-one"],
    [2, "Part One", "part-one-1"],
    [3, "Sub", "sub"],
  ]);
});
