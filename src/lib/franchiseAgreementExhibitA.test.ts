import { describe, expect, it } from "vitest";
import { EXHIBIT_A_LAYOUTS, normalizeArea, placeExhibitA } from "../../supabase/functions/fa-staff/exhibitALayout";

const layout = Object.values(EXHIBIT_A_LAYOUTS)[0];
// Fake font: every character is half the font size wide.
const measure = (text: string, size: number) => text.length * size * 0.5;

describe("Exhibit A Geographic Area placement", () => {
  it("prints a short area on the first printed line at the largest size", () => {
    const placed = placeExhibitA("Travis County, Texas", layout, measure);
    expect(placed).toEqual({ size: 10, rows: [{ text: "Travis County, Texas", x: layout.lines[0].x, y: layout.lines[0].y }] });
  });

  it("wraps long text and never lets a row run past its line", () => {
    const area = Array.from({ length: 60 }, (_, i) => `ZIP${78700 + i}`).join(", ");
    const placed = placeExhibitA(area, layout, measure)!;
    expect(placed.rows.length).toBeGreaterThan(1);
    expect(placed.rows.map((r) => r.text).join(" ")).toBe(area);
    const widthAt = (y: number) => layout.lines.find((l) => l.y === y)?.width ?? layout.overflow.width;
    for (const row of placed.rows) expect(measure(row.text, placed.size)).toBeLessThanOrEqual(widthAt(row.y));
  });

  it("refuses text that cannot fit, instead of cutting it off", () => {
    expect(placeExhibitA("word ".repeat(2000).trim(), layout, measure)).toBeNull();
  });

  it("keeps staff line breaks as separate rows", () => {
    const placed = placeExhibitA("Travis County\nWilliamson County", layout, measure)!;
    expect(placed.rows.map((r) => r.text)).toEqual(["Travis County", "Williamson County"]);
  });

  it("swaps curly quotes and long dashes, and rejects characters that cannot be printed", () => {
    expect(normalizeArea("  Austin’s  north side — ZIP 78758 ")).toBe("Austin's north side - ZIP 78758");
    expect(normalizeArea("Austin 🚀")).toBeNull();
  });
});
