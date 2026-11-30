export const TIPO_EVAL: Record<string, string> = {
  basica: 'Aptitudes básicas',
  gerencial: 'Aptitudes gerenciales',
}

export type ResultadoEval = { label: string; chip: string; barra: string; texto: string }

// Semáforo del resultado: 90% o más excelente, de 75% a 89% bueno, menos de 75% por mejorar
export function resultadoEval(pct: number): ResultadoEval {
  if (pct >= 90) return { label: 'Excelente', chip: 'bg-[#e6f0ea] text-[#2f7a54]', barra: 'bg-[#3fae7a]', texto: 'text-[#2f7a54]' }
  if (pct >= 75) return { label: 'Bueno', chip: 'bg-amber-50 text-amber-700', barra: 'bg-[#d99a1f]', texto: 'text-amber-700' }
  return { label: 'Por mejorar', chip: 'bg-red-50 text-red-600', barra: 'bg-[#c94f4f]', texto: 'text-red-600' }
}

export const NIVELES: Record<number, { label: string; activo: string; chip: string }> = {
  4: { label: 'Excelente (4)', activo: 'border-[#3fae7a] bg-[#e6f0ea]', chip: 'bg-[#3fae7a] text-white' },
  3: { label: 'Bueno (3)', activo: 'border-[#2296ad] bg-[#e3f3f7]', chip: 'bg-[#2296ad] text-white' },
  2: { label: 'Regular (2)', activo: 'border-[#d99a1f] bg-amber-50', chip: 'bg-[#d99a1f] text-white' },
  1: { label: 'Malo (1)', activo: 'border-[#c94f4f] bg-red-50', chip: 'bg-[#c94f4f] text-white' },
}
