/* Generated from @infinitum/office TypeScript — do not edit. Run packages/office/scripts/build-browser.mjs. */
/**
 * Cumulus://Podium presentation model. A Deck is an ordered list of Slides; each slide has a
 * layout, title, bullet points and speaker notes. Exports to Markdown, a plain-text outline,
 * and standalone HTML (one <section> per slide). Pure and DOM-free.
 */

                                                                          

                        
             
                      
                
                    
                
 

const escapeHtml = (s        )         =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

let counter = 0;
const newId = ()         => `s${Date.now().toString(36)}${(counter++).toString(36)}`;

export class Deck {
  title        ;
          slides          = [];

  constructor(title = "Untitled", slides          = []) {
    this.title = title;
    this.slides = slides.map((s) => ({ ...s }));
  }

  list()          {
    return this.slides.map((s) => ({ ...s, bullets: [...s.bullets] }));
  }

  count()         {
    return this.slides.length;
  }

          indexOf(id        )         {
    return this.slides.findIndex((s) => s.id === id);
  }

  get(id        )        {
    const s = this.slides[this.indexOf(id)];
    if (!s) throw new Error(`No slide ${id}`);
    return { ...s, bullets: [...s.bullets] };
  }

  addSlide(slide                 = {})        {
    return this.insertSlide(this.slides.length, slide);
  }

  insertSlide(at        , slide                 = {})        {
    const s        = {
      id: slide.id ?? newId(),
      layout: slide.layout ?? "title-content",
      title: slide.title ?? "",
      bullets: slide.bullets ? [...slide.bullets] : [],
      notes: slide.notes ?? "",
    };
    this.slides.splice(Math.max(0, Math.min(at, this.slides.length)), 0, s);
    return { ...s, bullets: [...s.bullets] };
  }

  updateSlide(id        , patch                            )        {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    const cur = this.slides[i] ;
    this.slides[i] = {
      ...cur,
      ...patch,
      bullets: patch.bullets ? [...patch.bullets] : cur.bullets,
    };
    return this.get(id);
  }

  removeSlide(id        )       {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    this.slides.splice(i, 1);
  }

  moveSlide(id        , toIndex        )       {
    const i = this.indexOf(id);
    if (i < 0) throw new Error(`No slide ${id}`);
    const [s] = this.slides.splice(i, 1);
    this.slides.splice(Math.max(0, Math.min(toIndex, this.slides.length)), 0, s );
  }

  /** Markdown: `# Deck`, then `## Slide title` with `- bullet` lines and a notes block. */
  toMarkdown()         {
    const parts = [`# ${this.title}`];
    for (const s of this.slides) {
      parts.push(s.layout === "section" ? `\n---\n\n## ${s.title}` : `\n## ${s.title || "(untitled slide)"}`);
      for (const b of s.bullets) parts.push(`- ${b}`);
      if (s.notes) parts.push(`\n> Notes: ${s.notes}`);
    }
    return parts.join("\n").trim() + "\n";
  }

  /** Numbered plain-text outline (title + bullet count per slide). */
  toOutline()         {
    return this.slides
      .map((s, i) => `${i + 1}. ${s.title || "(untitled)"}${s.bullets.length ? ` (${s.bullets.length} point${s.bullets.length === 1 ? "" : "s"})` : ""}`)
      .join("\n");
  }

  /** Standalone HTML, one <section> per slide. */
  toHTML()         {
    const sections = this.slides
      .map((s) => {
        const h = s.layout === "section" ? "h1" : "h2";
        const bullets = s.bullets.length ? `<ul>${s.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join("")}</ul>` : "";
        return `  <section class="slide ${s.layout}"><${h}>${escapeHtml(s.title)}</${h}>${bullets}</section>`;
      })
      .join("\n");
    return `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(this.title)}</title></head>\n<body>\n${sections}\n</body></html>\n`;
  }

  toJSON()                                     {
    return { title: this.title, slides: this.list() };
  }

  static fromJSON(data                                      )       {
    return new Deck(data.title ?? "Untitled", data.slides ?? []);
  }
}
