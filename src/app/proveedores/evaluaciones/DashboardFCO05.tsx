import { CATEGORIA_LABEL } from '@/lib/criteriosProveedores'

export type Prov = { id: string; nombre: string; categoria: string; periodicidad: string }
export type Ev = {
  id: string
  proveedor_id: string
  fecha_evaluacion: string
  es_na: boolean
  criterio_1: number | null
  criterio_2: number | null
  criterio_3: number | null
  criterio_4: number | null
  criterio_5: number | null
  criterio_6: number | null
  puntaje_ponderado: number | null
  calificacion_pct: number | null
  clasificacion: string | null
  observaciones: string | null
}

const th = 'border border-[#c6c6c6] bg-[#dbeef2] px-2 py-1 text-left text-[11px] font-semibold text-[#142e2b]'
const td = 'border border-[#e0e0e0] px-2 py-1 text-[12px]'

function Tarjeta({ titulo, valor, nota, color }: { titulo: string; valor: string; nota: string; color: string }) {
  return (
    <div className="rounded-lg border border-black/5 bg-white px-4 py-3" style={{ borderTop: `3px solid ${color}` }}>
      <p className="text-[11px] text-gray-500">{titulo}</p>
      <p className="text-[26px] font-semibold leading-tight" style={{ color }}>{valor}</p>
      <p className="text-[11px] text-gray-400">{nota}</p>
    </div>
  )
}

export default function DashboardFCO05({ provs, evs, anio }: { provs: Prov[]; evs: Ev[]; anio: number }) {
  const conClase = evs.filter((e) => !e.es_na && e.clasificacion)
  const tipoA = conClase.filter((e) => e.clasificacion === 'tipo_a').length
  const nas = evs.filter((e) => e.es_na).length

  // Última evaluación calificada por proveedor
  const ultima = new Map<string, Ev>()
  for (const e of conClase) {
    const u = ultima.get(e.proveedor_id)
    if (!u || u.fecha_evaluacion < e.fecha_evaluacion) ultima.set(e.proveedor_id, e)
  }
  const pct = (e?: Ev) => (e?.calificacion_pct == null ? null : Number(e.calificacion_pct))

  const categorias = Object.keys(CATEGORIA_LABEL).filter((c) => provs.some((p) => p.categoria === c))
  const resumen = categorias.map((c) => {
    const ps = provs.filter((p) => p.categoria === c)
    const vals = ps.map((p) => pct(ultima.get(p.id))).filter((v): v is number => v !== null)
    const prom = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null
    const trimestres = [0, 1, 2, 3].map((q) =>
      evs.filter((e) => {
        const p = provs.find((x) => x.id === e.proveedor_id)
        if (!p || p.categoria !== c || e.es_na || !e.clasificacion) return false
        const y = Number(e.fecha_evaluacion.slice(0, 4))
        const m = Number(e.fecha_evaluacion.slice(5, 7))
        return y === anio && Math.floor((m - 1) / 3) === q
      }).length
    )
    return { c, n: ps.length, prom, trimestres }
  })

  const planMejora = provs
    .map((p) => ({ p, u: ultima.get(p.id) }))
    .filter(({ u }) => !u || u.clasificacion === 'tipo_b')

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Tarjeta titulo="Proveedores en seguimiento" valor={String(provs.length)} nota="proveedores activos" color="#142e2b" />
        <Tarjeta titulo="Evaluaciones TIPO A" valor={String(tipoA)} nota="periodos ≥ 81 %" color="#217346" />
        <Tarjeta titulo="Tasa de desempeño TIPO A" valor={conClase.length ? `${tipoA}/${conClase.length}` : '—'} nota="evaluaciones completadas" color="#2296ad" />
        <Tarjeta titulo="Periodos N/A" valor={String(nas)} nota="sin servicio, fuera del cómputo" color="#b7791f" />
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-lg border border-black/5 bg-white">
          <p className="border-b border-black/5 px-3 py-1.5 text-[12.5px] font-semibold text-[#142e2b]">Resumen por categoría — puntaje promedio</p>
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Categoría</th><th className={th}>Prov.</th><th className={th}>% Cumpl.</th><th className={th}>Clasif.</th><th className={th}>Q1</th><th className={th}>Q2</th><th className={th}>Q3</th><th className={th}>Q4</th></tr></thead>
            <tbody>
              {resumen.map((r) => (
                <tr key={r.c}>
                  <td className={td}>{CATEGORIA_LABEL[r.c]}</td>
                  <td className={td + ' text-center'}>{r.n}</td>
                  <td className={td + ' text-center'}>{r.prom === null ? '—' : Math.round(r.prom * 100) + '%'}</td>
                  <td className={td + ' text-center font-semibold ' + (r.prom === null ? 'text-gray-400' : r.prom >= 0.81 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600')}>{r.prom === null ? 'Sin datos' : r.prom >= 0.81 ? 'TIPO A' : 'TIPO B'}</td>
                  {r.trimestres.map((n, i) => <td key={i} className={td + ' text-center ' + (n ? 'bg-emerald-50 text-emerald-700' : 'text-gray-300')}>{n || '—'}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="px-3 py-1 text-[10.5px] text-gray-400">Q1–Q4: evaluaciones calificadas en {anio}.</p>
        </div>

        <div className="overflow-x-auto rounded-lg border border-black/5 bg-white">
          <p className="border-b border-black/5 px-3 py-1.5 text-[12.5px] font-semibold text-[#142e2b]">Último puntaje por proveedor</p>
          <table className="w-full border-collapse">
            <thead><tr><th className={th}>Proveedor</th><th className={th}>Categoría</th><th className={th}>Últ. puntaje</th><th className={th}>Estado</th></tr></thead>
            <tbody>
              {provs.map((p) => {
                const u = ultima.get(p.id)
                const v = pct(u)
                return (
                  <tr key={p.id}>
                    <td className={td}>{p.nombre}</td>
                    <td className={td + ' text-gray-500'}>{CATEGORIA_LABEL[p.categoria] ?? p.categoria}</td>
                    <td className={td + ' text-center'}>{u?.puntaje_ponderado == null ? '—' : Number(u.puntaje_ponderado).toFixed(1)}</td>
                    <td className={td + ' text-center font-semibold ' + (v === null ? 'text-gray-400' : v >= 0.81 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600')}>{v === null ? 'Sin evaluar' : v >= 0.81 ? 'Aprobado' : 'Plan de mejora'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {planMejora.length > 0 && (
        <div className="rounded-lg border border-red-100 bg-red-50 px-3 py-2 text-[12px] text-red-700">
          <span className="font-semibold">Con plan de mejora o sin datos:</span> {planMejora.map(({ p, u }) => `${p.nombre} (${u ? 'TIPO B' : 'sin evaluar'})`).join(' · ')}
        </div>
      )}
    </div>
  )
}
