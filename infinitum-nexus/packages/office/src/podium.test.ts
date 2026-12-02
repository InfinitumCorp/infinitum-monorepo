import assert from "node:assert/strict";
import { test } from "node:test";
import { Deck } from "./podium.ts";

test("add / insert / move / remove slides", () => {
  const d = new Deck("Pitch");
  const a = d.addSlide({ title: "Intro" });
  const b = d.addSlide({ title: "Problem" });
  d.addSlide({ title: "Solution" });
  assert.equal(d.count(), 3);
  assert.deepEqual(d.list().map((s) => s.title), ["Intro", "Problem", "Solution"]);
  d.moveSlide(b.id, 0);
  assert.deepEqual(d.list().map((s) => s.title), ["Problem", "Intro", "Solution"]);
  d.removeSlide(a.id);
  assert.deepEqual(d.list().map((s) => s.title), ["Problem", "Solution"]);
});

test("updateSlide patches fields immutably", () => {
  const d = new Deck();
  const s = d.addSlide({ title: "X" });
  d.updateSlide(s.id, { title: "Y", bullets: ["one", "two"] });
  const got = d.get(s.id);
  assert.equal(got.title, "Y");
  assert.deepEqual(got.bullets, ["one", "two"]);
  // Mutating the returned copy must not affect the deck.
  got.bullets.push("three");
  assert.equal(d.get(s.id).bullets.length, 2);
});

test("markdown export", () => {
  const d = new Deck("Deck");
  d.addSlide({ title: "First", bullets: ["a", "b"], notes: "say hi" });
  d.addSlide({ layout: "section", title: "Part Two" });
  const md = d.toMarkdown();
  assert.match(md, /^# Deck/);
  assert.match(md, /## First/);
  assert.match(md, /- a\n- b/);
  assert.match(md, /> Notes: say hi/);
  assert.match(md, /---\n\n## Part Two/);
});

test("outline export", () => {
  const d = new Deck();
  d.addSlide({ title: "One", bullets: ["x"] });
  d.addSlide({ title: "Two" });
  assert.equal(d.toOutline(), "1. One (1 point)\n2. Two");
});

test("html export escapes and emits one section per slide", () => {
  const d = new Deck("T");
  d.addSlide({ title: "A <b>", bullets: ["x & y"] });
  d.addSlide({ layout: "section", title: "S" });
  const html = d.toHTML();
  assert.equal((html.match(/<section/g) || []).length, 2);
  assert.match(html, /A &lt;b&gt;/);
  assert.match(html, /x &amp; y/);
  assert.match(html, /<h1>S<\/h1>/);
});

test("JSON round-trip", () => {
  const d = new Deck("Deck");
  d.addSlide({ title: "Slide", bullets: ["b"] });
  const clone = Deck.fromJSON(d.toJSON());
  assert.equal(clone.title, "Deck");
  assert.deepEqual(clone.list().map((s) => s.title), ["Slide"]);
});
