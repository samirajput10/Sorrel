import "server-only";

/**
 * A deliberately small PDF writer (no dependencies) for tabular reports:
 * US Letter pages, the built-in Helvetica fonts, text, rules and filled
 * rectangles. Text is encoded as WinAnsi, so common punctuation (– · − é)
 * renders; anything outside it is replaced.
 */
const W = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584,
  584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278,
  278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500,
  500, 334, 260, 334, 584,
];

const WIN_ANSI: Record<string, number> = { "–": 0x96, "—": 0x97, "·": 0xb7, "•": 0x95, "’": 0x92, "‘": 0x91, "“": 0x93, "”": 0x94, "…": 0x85, "−": 0x2d, "×": 0xd7 };

function encode(s: string): number[] {
  const out: number[] = [];
  for (const ch of s) {
    const c = ch.codePointAt(0)!;
    if (c >= 32 && c < 127) out.push(c);
    else if (WIN_ANSI[ch] !== undefined) out.push(WIN_ANSI[ch]);
    else if (c >= 0xa0 && c <= 0xff) out.push(c);
    else out.push(0x3f);
  }
  return out;
}

export function textWidth(s: string, size: number, bold = false): number {
  let w = 0;
  for (const b of encode(s)) w += b >= 32 && b < 127 ? W[b - 32] : 556;
  return (w / 1000) * size * (bold ? 1.06 : 1);
}

function pdfString(s: string): string {
  return (
    "(" +
    encode(s)
      .map((b) => (b === 0x28 || b === 0x29 || b === 0x5c ? "\\" + String.fromCharCode(b) : b > 126 ? "\\" + b.toString(8).padStart(3, "0") : String.fromCharCode(b)))
      .join("") +
    ")"
  );
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(3)).join(" ");

export const PAGE = { width: 612, height: 792, margin: 48 };

export class PdfDoc {
  private pages: string[][] = [[]];

  get page() {
    return this.pages[this.pages.length - 1];
  }

  addPage() {
    this.pages.push([]);
  }

  get pageCount() {
    return this.pages.length;
  }

  /** y is measured from the top of the page. */
  text(x: number, y: number, s: string, opts: { size?: number; bold?: boolean; align?: "left" | "right" | "center"; color?: string } = {}) {
    const size = opts.size ?? 10;
    let tx = x;
    if (opts.align === "right") tx = x - textWidth(s, size, opts.bold);
    else if (opts.align === "center") tx = x - textWidth(s, size, opts.bold) / 2;
    this.page.push(`BT ${rgb(opts.color ?? "#1c1b19")} rg /${opts.bold ? "F2" : "F1"} ${size} Tf ${tx.toFixed(2)} ${(PAGE.height - y).toFixed(2)} Td ${pdfString(s)} Tj ET`);
  }

  line(x1: number, y1: number, x2: number, y2: number, color = "#e2ddd3", width = 0.75) {
    this.page.push(`${rgb(color)} RG ${width} w ${x1} ${PAGE.height - y1} m ${x2} ${PAGE.height - y2} l S`);
  }

  rect(x: number, y: number, w: number, h: number, color: string) {
    this.page.push(`${rgb(color)} rg ${x} ${(PAGE.height - y - h).toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  /** Truncate text to fit a width, adding an ellipsis. */
  fit(s: string, width: number, size: number, bold = false): string {
    if (textWidth(s, size, bold) <= width) return s;
    let t = s;
    while (t.length > 1 && textWidth(t + "…", size, bold) > width) t = t.slice(0, -1);
    return t + "…";
  }

  toBuffer(): Uint8Array {
    const objects: string[] = [];
    const add = (body: string) => objects.push(body) && objects.length;
    const catalog = add("");
    const pagesObj = add("");
    const f1 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
    const f2 = add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
    const kids: number[] = [];
    for (const ops of this.pages) {
      const content = ops.join("\n");
      const stream = add(`<< /Length ${Buffer.byteLength(content, "latin1")} >>\nstream\n${content}\nendstream`);
      kids.push(
        add(
          `<< /Type /Page /Parent ${pagesObj} 0 R /MediaBox [0 0 ${PAGE.width} ${PAGE.height}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${stream} 0 R >>`,
        ),
      );
    }
    objects[catalog - 1] = `<< /Type /Catalog /Pages ${pagesObj} 0 R >>`;
    objects[pagesObj - 1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(" ")}] /Count ${kids.length} >>`;

    let out = "%PDF-1.4\n%\xE2\xE3\xCF\xD3\n";
    const offsets: number[] = [];
    objects.forEach((body, i) => {
      offsets.push(Buffer.byteLength(out, "latin1"));
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    });
    const xref = Buffer.byteLength(out, "latin1");
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (const o of offsets) out += `${String(o).padStart(10, "0")} 00000 n \n`;
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return new Uint8Array(Buffer.from(out, "latin1"));
  }
}
