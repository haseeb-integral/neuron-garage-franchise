// Builds the signed agreement (the final file, or a marked in-progress copy): the exact finished copy every signer was shown, with the signatures
// printed in their places, followed by the Electronic Signature Record.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'npm:pdf-lib@1.17.1'
import { FA_FINAL_LAYOUTS, pdfSafe, wrapText, type FinalData, type Measure, type RecordLine } from './faFinalLayout.ts'

const INK = rgb(0.04, 0.16, 0.5)
const BLACK = rgb(0, 0, 0)
const GREY = rgb(0.35, 0.35, 0.35)
const RED = rgb(0.75, 0.1, 0.1)

/** Returns null when this agreement version has no signature placement set up. */
export async function buildFinalPdf(source: ArrayBuffer | Uint8Array, templateSha256: string, data: FinalData, record: RecordLine[],
  /** Set only for an in-progress copy. This note is printed in red at the top of every page, so it cannot pass as the final file. */
  notFinal?: string): Promise<Uint8Array | null> {
  const layout = FA_FINAL_LAYOUTS[templateSha256]
  if (!layout) return null
  const doc = await PDFDocument.load(source)
  const plain = await doc.embedFont(StandardFonts.Helvetica)
  const italic = await doc.embedFont(StandardFonts.HelveticaOblique)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const measure: Measure = (text, size, it) => (it ? italic : plain).widthOfTextAtSize(text, size)

  const agreementPages = doc.getPageCount()
  for (const s of layout(data, measure)) {
    if (s.page >= agreementPages) throw new Error('signature placement is outside the agreement')
    doc.getPage(s.page).drawText(s.text, { x: s.x, y: s.y, size: s.size, font: s.italic ? italic : plain, color: INK })
  }

  // The Electronic Signature Record.
  const W = 612, H = 792, M = 54, WIDTH = W - 2 * M
  const pages: PDFPage[] = []
  let page!: PDFPage, y = 0
  const newPage = () => { page = doc.addPage([W, H]); pages.push(page); y = H - M - 18 }
  const need = (h: number) => { if (y - h < M + 16) newPage() }
  const draw = (text: string, font: PDFFont, size: number, x: number, color = BLACK) => { page.drawText(text, { x, y, size, font, color }) }
  newPage()
  for (const l of record) {
    if (l.style === 'gap') { y -= 8; continue }
    const [font, size, lead, indent, color] = l.style === 'title' ? [bold, 16, 22, 0, BLACK] as const
      : l.style === 'heading' ? [bold, 11, 16, 0, BLACK] as const
      : l.style === 'quote' ? [plain, 9, 12, 14, GREY] as const
      : [plain, 9.5, 13, 0, BLACK] as const
    const rows = wrapText(l.text, WIDTH - indent, size, (t, s) => font.widthOfTextAtSize(t, s))
    // Keep a heading with the lines under it.
    need(l.style === 'heading' ? lead + 40 : lead)
    for (const row of rows.length ? rows : ['']) {
      need(lead)
      if (row) draw(row, font, size, M + indent, color)
      y -= lead
    }
  }
  pages.forEach((p, i) => {
    p.drawText('Electronic Signature Record - Neuron Garage Franchise Agreement', { x: M, y: H - M + 4, size: 8, font: plain, color: GREY })
    p.drawText(pdfSafe(`Record page ${i + 1} of ${pages.length}`), { x: M, y: M - 14, size: 8, font: plain, color: GREY })
  })
  if (notFinal) {
    const note = pdfSafe(notFinal)
    for (const p of doc.getPages()) {
      const { width, height } = p.getSize()
      let size = 8
      while (size > 5 && bold.widthOfTextAtSize(note, size) > width - 48) size -= 0.5
      p.drawText(note, { x: (width - bold.widthOfTextAtSize(note, size)) / 2, y: height - 16, size, font: bold, color: RED })
    }
  }
  doc.setTitle(notFinal ? 'Neuron Garage Franchise Agreement - NOT FINAL (in-progress copy)' : 'Neuron Garage Franchise Agreement - Fully Signed')
  return await doc.save()
}
