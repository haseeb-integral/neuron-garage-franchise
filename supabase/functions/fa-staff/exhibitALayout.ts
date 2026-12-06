// Where the Geographic Area is printed on Exhibit A. Pure rules: no PDF library here, so the
// browser tests and the server share them. Placement is locked to one agreement version by its fingerprint.
export interface ExhibitALayout {
  /** Zero-based page of Exhibit A. */
  pageIndex: number
  /** Printed blank lines, top to bottom. x/y are PDF points for the text baseline. */
  lines: { x: number; y: number; width: number }[]
  /** Blank space under the printed lines, used only when the text needs more room. */
  overflow: { x: number; width: number; firstY: number; lineHeight: number; maxLines: number }
}

export const EXHIBIT_A_LAYOUTS: Record<string, ExhibitALayout> = {
  // "2026 Franchise Agreement" (49 pages). Exhibit A is page 45.
  '0374af33e861410839353e163077e1055039183f30767bc8034014c9f703dd0d': {
    pageIndex: 44,
    lines: [
      { x: 209, y: 656.5, width: 328 },
      { x: 74, y: 642.5, width: 463 },
      { x: 74, y: 629.5, width: 463 },
      { x: 74, y: 615.5, width: 463 },
      { x: 74, y: 601.5, width: 463 },
      { x: 74, y: 587.5, width: 355 },
    ],
    overflow: { x: 74, width: 463, firstY: 573.5, lineHeight: 14, maxLines: 6 },
  },
}

export const EXHIBIT_A_FONT_SIZES = [10, 9, 8]
export const EXHIBIT_A_MAX_CHARS = 1200

/** Swap characters the PDF font cannot print. Returns null when something still cannot be printed. */
export function normalizeArea(input: string): string | null {
  const text = input
    .replace(/[\u2018\u2019\u2032]/g, "'").replace(/[\u201C\u201D\u2033]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, '-').replace(/\u2026/g, '...').replace(/[\t\u00A0]/g, ' ')
    .replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/ +/g, ' ').trim()).join('\n').trim()
  return /^[\n\x20-\x7E\xA1-\xFF]*$/.test(text) ? text : null
}

export interface PlacedRow { text: string; x: number; y: number }

/**
 * Fit the area onto the Exhibit A lines. Tries the largest font first.
 * Returns null when the text cannot fit even at the smallest size.
 */
export function placeExhibitA(
  area: string, layout: ExhibitALayout, measure: (text: string, size: number) => number,
): { size: number; rows: PlacedRow[] } | null {
  const slots = [
    ...layout.lines,
    ...Array.from({ length: layout.overflow.maxLines }, (_, i) => ({
      x: layout.overflow.x, width: layout.overflow.width, y: layout.overflow.firstY - i * layout.overflow.lineHeight,
    })),
  ]
  for (const size of EXHIBIT_A_FONT_SIZES) {
    const rows: PlacedRow[] = []
    let slot = 0
    let ok = true
    for (const paragraph of area.split('\n')) {
      if (!paragraph) continue
      let words = paragraph.split(' ')
      let current = ''
      while (words.length) {
        if (slot >= slots.length) { ok = false; break }
        const width = slots[slot].width
        const word = words[0]
        const next = current ? `${current} ${word}` : word
        if (measure(next, size) <= width) { current = next; words.shift(); continue }
        if (current) { rows.push({ text: current, x: slots[slot].x, y: slots[slot].y }); slot++; current = ''; continue }
        // One word wider than the line: break it by characters.
        let cut = word.length - 1
        while (cut > 1 && measure(word.slice(0, cut), size) > width) cut--
        rows.push({ text: word.slice(0, cut), x: slots[slot].x, y: slots[slot].y }); slot++
        words = [word.slice(cut), ...words.slice(1)]
      }
      if (!ok) break
      if (current) {
        if (slot >= slots.length) { ok = false; break }
        rows.push({ text: current, x: slots[slot].x, y: slots[slot].y }); slot++
      }
    }
    if (ok && rows.length) return { size, rows }
  }
  return null
}
