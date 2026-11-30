/** Ekspor laporan tanpa dependency eksternal (PDF & Excel-compatible). */

type PdfLine = { text: string; size?: number; bold?: boolean }

function ascii(value: string) {
  return value
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/[^\x20-\x7E]/g, '')
}

function escapePdf(value: string) {
  return ascii(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

export function downloadPdf(filename: string, title: string, lines: PdfLine[]) {
  const pageSize = 842
  const margin = 48
  const leading = 14
  const usable = pageSize - margin * 2

  const pages: PdfLine[][] = []
  let current: PdfLine[] = []
  let height = 0
  for (const line of lines) {
    const size = line.size ?? 10
    const lineHeight = size + 5
    if (height + lineHeight > usable && current.length) {
      pages.push(current)
      current = []
      height = 0
    }
    current.push(line)
    height += lineHeight
  }
  if (current.length || !pages.length) pages.push(current)

  const objects: string[] = []
  objects.push('<< /Type /Catalog /Pages 2 0 R >>')
  objects.push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${5 + i * 2} 0 R`).join(' ')}] /Count ${pages.length} >>`)
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>')
  objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>')

  pages.forEach((pageLines, pageIndex) => {
    let y = pageSize - margin
    let content = 'BT\n'
    for (const line of pageLines) {
      const size = line.size ?? 10
      const font = line.bold ? '/F2' : '/F1'
      content += `${font} ${size} Tf 1 0 0 1 ${margin} ${y} Tm (${escapePdf(line.text)}) Tj\n`
      y -= size + 5
    }
    content += 'ET\n'
    const stream = `${content}endstream`
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 ${pageSize}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${6 + pageIndex * 2} 0 R >>`)
    objects.push(`<< /Length ${Buffer.byteLength(content, 'ascii')} >>\nstream\n${stream}`)
  })

  let output = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, 'ascii'))
    output += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const xref = Buffer.byteLength(output, 'ascii')
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  offsets.forEach((offset) => {
    output += `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`

  const blob = new Blob([output], { type: 'application/pdf' })
  triggerDownload(blob, filename)
}

export function downloadExcel(
  filename: string,
  title: string,
  headers: string[],
  rows: (string | number)[][],
) {
  const escapeCell = (value: string | number) =>
    String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')

  const html = `<!doctype html><html><head><meta charset="utf-8"><title>${escapeCell(title)}</title></head><body>
  <h2>${escapeCell(title)}</h2>
  <table border="1" cellpadding="6" cellspacing="0">
    <thead><tr>${headers.map((h) => `<th>${escapeCell(h)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeCell(cell)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></body></html>`
  const blob = new Blob(['\uFEFF', html], { type: 'application/vnd.ms-excel;charset=utf-8' })
  triggerDownload(blob, filename)
}

export function downloadJson(filename: string, content: string) {
  triggerDownload(new Blob([content], { type: 'application/json' }), filename)
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
