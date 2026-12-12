import { dayLabel } from "@/lib/admin-format";
import { can, getAdmin } from "@/lib/server/auth";
import { bestSellers, salesByCategory, series, totalsFor, type Totals } from "@/lib/server/data/analytics";
import { dec, download, toCsv } from "@/lib/server/csv";
import { PAGE, PdfDoc } from "@/lib/server/pdf";
import { rateLimit } from "@/lib/server/rate-limit";
import { storeTimezone } from "@/lib/server/store";
import { diffDays, isDay, makePeriod } from "@/lib/tz";

/** Sales report export (CSV or PDF) for a date range in the store time zone. Admin only. */
export async function GET(req: Request) {
  const admin = await getAdmin();
  if (!admin) return Response.json({ error: "Not signed in" }, { status: 401 });
  if (!can(admin.role, "analytics:view")) return Response.json({ error: "Forbidden" }, { status: 403 });
  if (!rateLimit(`export:${admin.id}`, 30, 60_000).ok) return Response.json({ error: "Too many exports" }, { status: 429 });

  const url = new URL(req.url);
  const from = url.searchParams.get("from");
  const to = url.searchParams.get("to");
  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  if (!isDay(from) || !isDay(to) || from > to || diffDays(from, to) > 3660) {
    return Response.json({ error: "Give from and to as YYYY-MM-DD (at most 10 years apart)" }, { status: 400 });
  }
  const tz = storeTimezone();
  const period = makePeriod(from, to, tz, "custom", `${from} – ${to}`);
  const [totals, days, best, cats] = await Promise.all([totalsFor(period), series(period, tz, "day"), bestSellers(period, 15), salesByCategory(period)]);
  const name = `sorrel-sales-${from}_to_${to}`;

  if (format === "csv") {
    const head = ["Date", "Paid orders", "Units", "Gross sales", "Discounts", "Refunds", "Net sales", "Shipping", "Net revenue", "Average order value"];
    const row = (label: string, t: Totals) => [label, t.orders, t.units, dec(t.gross), dec(t.discounts), dec(t.refunds), dec(t.net), dec(t.shipping), dec(t.revenue), dec(t.aov)];
    const rows: unknown[][] = [
      [`Sorrel sales report ${from} to ${to}`, `Time zone: ${tz}`, "Currency: USD"],
      [],
      head,
      ...days.map((d) => row(d.key, d)),
      row("Total", totals),
      [],
      ["Best sellers", "Units", "Item sales"],
      ...best.map((b) => [b.name, b.units, dec(b.sales)]),
      [],
      ["Category", "Units", "Item sales"],
      ...cats.map((c) => [c.name, c.units, dec(c.sales)]),
    ];
    return download(toCsv(rows), `${name}.csv`, "text/csv; charset=utf-8");
  }

  // ----------------------------------------------------------------- PDF
  const pdf = new PdfDoc();
  const M = PAGE.margin;
  const right = PAGE.width - M;
  const money = (c: number) => `${c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  let y = M;
  const ensure = (h: number) => {
    if (y + h > PAGE.height - M) {
      pdf.addPage();
      y = M;
    }
  };

  pdf.text(M, y + 14, "Sorrel — Sales report", { size: 18, bold: true });
  y += 34;
  pdf.text(M, y, `${dayLabel(from, true)} – ${dayLabel(to, true)} · ${period.days} days · ${tz} · USD`, { size: 10, color: "#625d55" });
  y += 14;
  pdf.text(M, y, `Generated ${new Date().toISOString().slice(0, 16).replace("T", " ")} UTC by ${admin.name}`, { size: 8, color: "#625d55" });
  y += 26;

  const lines: [string, number, boolean][] = [
    ["Gross sales", totals.gross, false],
    ["Discounts", -totals.discounts, false],
    ["Refunds", -totals.refunds, false],
    ["Net sales", totals.net, true],
    ["Shipping charged", totals.shipping, false],
    ["Net revenue", totals.revenue, true],
  ];
  pdf.text(M, y, "Revenue breakdown", { size: 12, bold: true });
  y += 16;
  for (const [label, v, strong] of lines) {
    pdf.text(M, y, label, { size: 10, bold: strong });
    pdf.text(M + 260, y, money(v), { size: 10, bold: strong, align: "right" });
    y += 6;
    pdf.line(M, y, M + 260, y);
    y += 12;
  }
  pdf.text(M, y, `Paid orders: ${totals.orders.toLocaleString("en-US")}   ·   Units: ${totals.units.toLocaleString("en-US")}   ·   Average order value: ${money(totals.aov)}`, { size: 10 });
  y += 14;
  pdf.text(M, y, "Revenue counts paid, non-cancelled orders on the day payment was received. Refunds are dated by when they were issued.", { size: 8, color: "#625d55" });
  y += 26;

  const table = (title: string, cols: { label: string; x: number; align?: "right" }[], data: string[][]) => {
    ensure(48);
    pdf.text(M, y, title, { size: 12, bold: true });
    y += 18;
    const header = () => {
      pdf.rect(M, y - 11, right - M, 16, "#f0ede6");
      for (const c of cols) pdf.text(c.x, y, c.label, { size: 8, bold: true, align: c.align, color: "#4a4640" });
      y += 16;
    };
    header();
    for (const r of data) {
      if (y + 14 > PAGE.height - M) {
        pdf.addPage();
        y = M;
        header();
      }
      r.forEach((cell, i) => {
        const c = cols[i];
        const width = (cols[i + 1]?.x ?? right) - c.x - 8;
        pdf.text(c.x, y, c.align ? cell : pdf.fit(cell, width, 9), { size: 9, align: c.align });
      });
      y += 4;
      pdf.line(M, y, right, y);
      y += 10;
    }
    y += 16;
  };

  table(
    "Daily sales",
    [
      { label: "Date", x: M },
      { label: "Orders", x: M + 130, align: "right" },
      { label: "Gross", x: M + 210, align: "right" },
      { label: "Discounts", x: M + 285, align: "right" },
      { label: "Refunds", x: M + 355, align: "right" },
      { label: "Shipping", x: M + 425, align: "right" },
      { label: "Net revenue", x: right, align: "right" },
    ],
    [...days, { ...totals, key: "Total" }].map((d) => [
      d.key === "Total" ? "Total" : dayLabel(d.key, true),
      String(d.orders),
      money(d.gross),
      money(-d.discounts),
      money(-d.refunds),
      money(d.shipping),
      money(d.revenue),
    ]),
  );
  table(
    "Best sellers",
    [
      { label: "Product", x: M },
      { label: "Units", x: M + 380, align: "right" },
      { label: "Item sales", x: right, align: "right" },
    ],
    best.length ? best.map((b) => [b.name, String(b.units), money(b.sales)]) : [["No sales in this period", "", ""]],
  );
  table(
    "Sales by category",
    [
      { label: "Category", x: M },
      { label: "Units", x: M + 380, align: "right" },
      { label: "Item sales", x: right, align: "right" },
    ],
    cats.length ? cats.map((c) => [c.name, String(c.units), money(c.sales)]) : [["No sales in this period", "", ""]],
  );

  return download(pdf.toBuffer(), `${name}.pdf`, "application/pdf");
}
