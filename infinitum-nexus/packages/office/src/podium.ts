/**
 * Cumulus://Podium presentation model. A Deck is an ordered list of Slides; each slide has a
 * layout, title, bullet points and speaker notes. Exports to Markdown, a plain-text outline,
 * and standalone HTML (one <section> per slide). Pure and DOM-free.
 */

export type SlideLayout = "title" | "title-content" | "section" | "blank";

export interface Slide {
  id: string;
  layout: SlideLayout;
  title: string;
  bullets: string[];
  notes: string;
}

const escapeHtml = (s: string): string =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let counter = 0;
const newId = (): string => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

export class Deck {
  title: string;
  private slides: Slide[] = [];

  constructor(title = "Untitled", slides: Slide[] = []) {
    this.title = title;
    this.slides = slides.map((s) => ({ ...s }));
  }

  list(): Slide[] {
    return this.slides.map((s) => ({ ...s, bullets: [...s.bullets] }));
  }

  count(): number {
    return this.slides.length;
  }

  private indexOf(id: string): number {
    return this.slides.findIndex((s) => s.id === id);
  }

  get(id: string): Slide {
    const s = this.slides[this.indexOf(id)];
    if (!s) throw new Error(`No slide ${id}`);
    return { ...s, bullets: [...s.bullets] };
  }

  addSlide(slide: Partial<Slide> = {}): Slide {
    return this.insertSlide(this.slides.length, slide);
  }

  insertSlide(at: number, slide: Partial<Slide> = {}): Slide {
    const s: Slide = {
      id: slide.id ?? newId(),
      layout: slide.layout ?? "title-content",
      title: slide.title ?? "",
      bullets: slide.bullets ? [...slide.bullets] : [],
      notes: slide.notes ?? "",
    };
    this.slides.splice(Math.max(0, Math.min(at, this.slides.length)), 0, s);
    return { ...s, bullets: [...s.bullets] };
  }

  updateSlide(id: string, patch: Partial<Omit<Slide, "id">>): Slide {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    const cur = this.slides[i]!;
    this.slides[i] = {
      ...cur,
      ...patch,
      bullets: patch.bullets ? [...patch.bullets] : cur.bullets,
    };
    return this.get(id);
  }

  removeSlide(id: string): void {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    this.slides.splice(i, 1);
  }

  moveSlide(id: string, toIndex: number): void {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    const [s] = this.slides.splice(i, 1);
    this.slides.splice(Math.max(0, Math.min(toIndex, this.slides.length)), 0, s!);
  }

  /** Markdown: `# Deck`, then `## Slide title` with `- bullet` lines and a notes block. */
  toMarkdown(): string {
    const parts = [`# ${this.title}`];
    for (const s of this.slides) {
      parts.push(s.layout === "section" ? `\n---\n\n## ${s.title}` : `\n## ${s.title || "(untitled slide)"}`);
      for (const b of s.bullets) parts.push(`- ${b}`);
      if (s.notes) parts.push(`\n> Notes: ${s.notes}`);
    }
    return parts.join("\n").trim() + "\n";
  }

  /** Numbered plain-text outline (title + bullet count per slide). */
  toOutline(): string {
    return this.slides
      .map((s, i) => `${i + 1}. ${s.title || "(untitled)"}${s.bullets.length ? ` (${s.bullets.length} point${s.bullets.length === 1 ? "" : "s"})` : ""}`)
      .join("\n");
  }

  /** Standalone HTML, one <section> per slide. */
  toHTML(): string {
    const sections = this.slides
      .map((s) => {
        const h = s.layout === "section" ? "h1" : "h2";
        const bullets = s.bullets.length ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : "";
        return `  <section class="slide ${s.layout}"><${h}>${escapeHtml(s.title)}</${h}>${bullets}</section>`;
      })
      .join("\n");
    return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(this.title)}</title></head>\n<body>\n${sections}\n</body></html>\n`;
  }

  toJSON(): { title: string; slides: Slide[] } {
    return { title: this.title, slides: this.list() };
  }

  static fromJSON(data: { title?: string; slides?: Slide[] }): Deck {
    return new Deck(data.title ?? "Untitled", data.slides ?? []);
  }
}
