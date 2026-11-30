// Generador mínimo de PDF (texto, Helvetica) sin dependencias externas.
export type Linea = { t: string; b?: boolean; s?: number; x?: number; gap?: number }

function limpio(s: string): string {
  let o = ''
  for (const ch of s) {
    const c = ch.charCodeAt(0)
    o += c < 256 ? ch : ch === '→' ? '->' : ch === '—' || ch === '–' ? '-' : '?'
  }
  return o
}

function esc(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

export function crearPdf(lineas: Linea[]): Buffer {
  const W = 595
  const H = 842
  const M = 40
  const paginas: string[] = []
  let cur = ''
  let y = H - M
  const nueva = () => {
    if (cur) paginas.push(cur)
    cur = ''
    y = H - M
  }
  for (const l of lineas) {
    const size = l.s ?? 10
    const lh = size * 1.45
    const x = M + (l.x ?? 0)
    const maxChars = Math.max(10, Math.floor((W - M - x) / (size * 0.52)))
    y -= l.gap ?? 0
    const palabras = limpio(l.t).split(' ')
    const ren: string[] = []
    let r = ''
    for (const p of palabras) {
      if ((r + ' ' + p).trim().length > maxChars && r) {
        ren.push(r)
        r = p
      } else r = (r + ' ' + p).trim()
    }
    ren.push(r)
    for (const t of ren) {
      if (y - lh < M) nueva()
      y -= lh
      cur += 'BT /' + (l.b ? 'F2' : 'F1') + ' ' + size + ' Tf ' + x + ' ' + y.toFixed(1) + ' Td (' + esc(t) + ') Tj ET\n'
    }
  }
  if (cur || paginas.length === 0) paginas.push(cur)

  const objs: string[] = []
  const n = paginas.length
  const kids = paginas.map((_, i) => 6 + 2 * i + ' 0 R').join(' ')
  objs[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objs[2] = '<< /Type /Pages /Kids [' + kids + '] /Count ' + n + ' >>'
  objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'
  paginas.forEach((c, i) => {
    objs[5 + 2 * i] = '<< /Length ' + c.length + ' >>\nstream\n' + c + 'endstream'
    objs[6 + 2 * i] =
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ' + (5 + 2 * i) + ' 0 R >>'
  })
  let out = '%PDF-1.4\n'
  const offs: number[] = []
  for (let i = 1; i < objs.length; i++) {
    offs[i] = out.length
    out += i + ' 0 obj\n' + objs[i] + '\nendobj\n'
  }
  const xref = out.length
  out += 'xref\n0 ' + objs.length + '\n0000000000 65535 f \n'
  for (let i = 1; i < objs.length; i++) out += String(offs[i]).padStart(10, '0') + ' 00000 n \n'
  out += 'trailer\n<< /Size ' + objs.length + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF'
  return Buffer.from(out, 'latin1')
}
