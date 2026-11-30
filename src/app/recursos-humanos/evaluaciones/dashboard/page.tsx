import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { TIPO_EVAL, resultadoEval } from '@/lib/evaluaciones'

type Asig = {
  id: string
  campana_id: string
  evaluado_nombre: string
  evaluado_puesto: string | null
  evaluador_nombre: string | null
  tipo: string
  estatus: string
  porcentaje: number | null
}

function prom(xs: number[]) {
  return xs.length > 0 ? xs.reduce((s, x) => s + x, 0) / xs.length : 0
}

function Barra({ etiqueta, pct, detalle }: { etiqueta: string; pct: number; detalle?: string }) {
  const r = resultadoEval(pct)
  return (
    <div className="flex items-center gap-2 text-[12px]">
      <span className="w-48 shrink-0 truncate text-by-gray-dark" title={etiqueta}>
        {etiqueta}
      </span>
      <div className="h-3 flex-1 overflow-hidden rounded-full bg-black/5">
        <div className={'h-full rounded-full ' + r.barra} style={{ width: Math.min(100, pct) + '%' }} />
      </div>
      <span className={'w-24 shrink-0 text-right font-medium ' + r.texto}>
        {pct.toFixed(1)}% {detalle ?? ''}
      </span>
    </div>
  )
}

export default async function DashboardEvaluaciones({
  searchParams,
}: {
  searchParams: Promise<{ campana?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const supabase = await createClient()
  const gestor = quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')

  if (!gestor) {
    return (
      <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/evaluaciones/dashboard">
        <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">
          El dashboard de evaluaciones es solo para Recursos Humanos y el Coordinador del SGI.
        </div>
      </AppShell>
    )
  }

  const { data: camp } = await supabase
    .from('rrhh_eval_campanas')
    .select('id, nombre, anio')
    .order('anio', { ascending: true })
  const campanas = camp ?? []
  const sel = campanas.find((c) => c.id === sp.campana) ?? campanas[campanas.length - 1]

  const { data: todasData } = await supabase
    .from('rrhh_eval_asignaciones')
    .select('id, campana_id, evaluado_nombre, evaluado_puesto, evaluador_nombre, tipo, estatus, porcentaje')
  const todas = (todasData ?? []) as Asig[]
  const deCampana = todas.filter((a) => sel && a.campana_id === sel.id)
  const hechas = deCampana.filter((a) => a.estatus === 'completada' && a.porcentaje !== null)

  const { data: respData } = sel
    ? await supabase
        .from('rrhh_eval_respuestas')
        .select('asignacion_id, calificacion, aspecto:rrhh_eval_aspectos(nombre, tipo, orden)')
        .in('asignacion_id', hechas.map((h) => h.id))
    : { data: [] }
  type Resp = { asignacion_id: string; calificacion: number; aspecto: { nombre: string; tipo: string; orden: number } | { nombre: string; tipo: string; orden: number }[] | null }
  const resp = ((respData ?? []) as Resp[]).map((r) => ({
    ...r,
    aspecto: Array.isArray(r.aspecto) ? r.aspecto[0] : r.aspecto,
  }))
  const nombreAsig = new Map(hechas.map((h) => [h.id, h.evaluado_nombre]))

  const promedioGlobal = prom(hechas.map((h) => Number(h.porcentaje)))
  const excelentes = hechas.filter((h) => Number(h.porcentaje) >= 90).length
  const mejorar = hechas.filter((h) => Number(h.porcentaje) < 75).length
  const avance = deCampana.length > 0 ? Math.round((hechas.length / deCampana.length) * 100) : 0

  const porAnio = campanas.map((c) => {
    const hs = todas.filter((a) => a.campana_id === c.id && a.estatus === 'completada' && a.porcentaje !== null)
    return { nombre: String(c.anio), n: hs.length, pct: prom(hs.map((h) => Number(h.porcentaje))) }
  })

  const tipos = ['basica', 'gerencial']
  const porAspecto = tipos.map((t) => {
    const mapa = new Map<string, { orden: number; vals: number[] }>()
    for (const r of resp) {
      if (!r.aspecto || r.aspecto.tipo !== t) continue
      const m = mapa.get(r.aspecto.nombre) ?? { orden: r.aspecto.orden, vals: [] }
      m.vals.push(r.calificacion)
      mapa.set(r.aspecto.nombre, m)
    }
    return {
      tipo: t,
      filas: Array.from(mapa.entries())
        .map(([nombre, m]) => ({ nombre, orden: m.orden, pct: (prom(m.vals) / 4) * 100 }))
        .sort((a, b) => a.orden - b.orden),
    }
  })

  const ranking = [...hechas].sort((a, b) => Number(b.porcentaje) - Number(a.porcentaje))

  const porEvaluador = Array.from(
    hechas.reduce((m, h) => {
      const k = h.evaluador_nombre ?? 'Sin evaluador'
      m.set(k, [...(m.get(k) ?? []), Number(h.porcentaje)])
      return m
    }, new Map<string, number[]>())
  ).map(([nombre, v]) => ({ nombre, pct: prom(v), n: v.length }))

  const bajos = resp.filter((r) => r.calificacion <= 2 && r.aspecto)

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/evaluaciones/dashboard">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-medium text-by-gray-dark">Dashboard de evaluación del desempeño</p>
          <div className="flex flex-wrap gap-2">
            {campanas.map((c) => (
              <Link
                key={c.id}
                href={'/recursos-humanos/evaluaciones/dashboard?campana=' + c.id}
                className={
                  'rounded-md px-3 py-1.5 text-[12px] ' +
                  (sel && c.id === sel.id ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')
                }
              >
                {c.anio}
              </Link>
            ))}
          </div>
        </div>

        {!sel && <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">Todavía no hay evaluaciones registradas.</div>}

        {sel && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
              <KpiCard titulo="Avance" valor={avance + '%'} detalle={hechas.length + ' de ' + deCampana.length + ' contestadas'} tono="teal" />
              <KpiCard titulo="Resultado promedio" valor={promedioGlobal.toFixed(1) + '%'} detalle={sel.nombre} tono={promedioGlobal >= 90 ? 'green' : promedioGlobal >= 75 ? 'amber' : 'red'} />
              <KpiCard titulo="Excelentes" valor={String(excelentes)} detalle="90% o más" tono="green" />
              <KpiCard titulo="Por mejorar" valor={String(mejorar)} detalle="menos de 75%" tono={mejorar > 0 ? 'red' : 'violet'} />
              <KpiCard titulo="Calificaciones 1 o 2" valor={String(bajos.length)} detalle="requieren acción" tono={bajos.length > 0 ? 'amber' : 'dark'} />
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
                <p className="mb-3 text-[13px] font-semibold text-[#142e2b]">Resultado promedio por año</p>
                <div className="flex flex-col gap-2">
                  {porAnio.map((p) => (
                    <Barra key={p.nombre} etiqueta={p.nombre} pct={p.pct} detalle={'(' + p.n + ')'} />
                  ))}
                </div>
              </div>
              <div className="rounded-xl border border-[#6d5bd0]/30 bg-gradient-to-b from-[#6d5bd0]/10 to-white p-4 shadow-sm">
                <p className="mb-3 text-[13px] font-semibold text-[#142e2b]">Resultado promedio por evaluador</p>
                <div className="flex flex-col gap-2">
                  {porEvaluador.length === 0 && <p className="text-[12px] text-by-gray-light">Sin evaluaciones contestadas.</p>}
                  {porEvaluador.map((p) => (
                    <Barra key={p.nombre} etiqueta={p.nombre} pct={p.pct} detalle={'(' + p.n + ')'} />
                  ))}
                </div>
              </div>
            </div>

            {porAspecto.map(
              (g) =>
                g.filas.length > 0 && (
                  <div key={g.tipo} className="rounded-xl border border-[#3fae7a]/30 bg-gradient-to-b from-[#3fae7a]/10 to-white p-4 shadow-sm">
                    <p className="mb-3 text-[13px] font-semibold text-[#142e2b]">Promedio por aspecto · {TIPO_EVAL[g.tipo]}</p>
                    <div className="flex flex-col gap-2">
                      {g.filas.map((f) => (
                        <Barra key={f.nombre} etiqueta={f.nombre} pct={f.pct} />
                      ))}
                    </div>
                  </div>
                )
            )}

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
              <p className="px-4 pt-3 text-[13px] font-semibold text-[#142e2b]">Resultados por persona (FRH-04 Concentrado de evaluaciones de desempeño)</p>
              <table className="mt-2 w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left">Evaluado</th>
                    <th className="px-3 py-2 text-left">Tipo</th>
                    <th className="px-3 py-2 text-left">Evaluador</th>
                    <th className="px-3 py-2 text-left">Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {ranking.map((a) => {
                    const r = resultadoEval(Number(a.porcentaje))
                    return (
                      <tr key={a.id} className="border-t border-black/5">
                        <td className="px-3 py-2 font-medium text-by-gray-dark">
                          <Link href={'/recursos-humanos/evaluaciones/' + a.id}>{a.evaluado_nombre}</Link>
                        </td>
                        <td className="px-3 py-2 text-by-gray-light">{TIPO_EVAL[a.tipo]}</td>
                        <td className="px-3 py-2 text-by-gray-light">{a.evaluador_nombre}</td>
                        <td className="px-3 py-2">
                          <span className={'rounded-full px-2 py-0.5 text-[11px] ' + r.chip}>
                            {Number(a.porcentaje).toFixed(1)}% · {r.label}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {bajos.length > 0 && (
              <div className="rounded-xl border border-[#d99a1f]/40 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm">
                <p className="mb-2 text-[13px] font-semibold text-[#142e2b]">Aspectos con 1 o 2: definir acciones y capacitación con el jefe del área (PRH-02)</p>
                <ul className="list-disc pl-5 text-[12.5px] text-by-gray-dark">
                  {bajos.map((b, i) => (
                    <li key={i}>
                      {nombreAsig.get(b.asignacion_id)}: {b.aspecto?.nombre} ({b.calificacion})
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
