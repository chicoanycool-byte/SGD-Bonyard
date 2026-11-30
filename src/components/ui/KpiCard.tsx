export type TonoKpi = 'teal' | 'green' | 'amber' | 'red' | 'violet' | 'dark'

const TONOS: Record<TonoKpi, string> = {
  teal: 'from-[#2296ad] to-[#4fb8cf]',
  green: 'from-[#3fae7a] to-[#6fcf9c]',
  amber: 'from-[#d99a1f] to-[#f0c05a]',
  red: 'from-[#c94f4f] to-[#e57f7f]',
  violet: 'from-[#6d5bd0] to-[#9a8cf0]',
  dark: 'from-[#142e2b] to-[#2d5a52]',
}

export default function KpiCard({
  titulo,
  valor,
  detalle,
  tono = 'teal',
}: {
  titulo: string
  valor: string
  detalle?: string
  tono?: TonoKpi
}) {
  return (
    <div className={'rounded-xl bg-gradient-to-br p-4 text-white shadow-sm ' + TONOS[tono]}>
      <p className="text-[11px] font-medium uppercase tracking-wide text-white/85">{titulo}</p>
      <p className="mt-1 text-[26px] font-semibold leading-tight">{valor}</p>
      {detalle && <p className="mt-0.5 text-[11.5px] text-white/85">{detalle}</p>}
    </div>
  )
}
