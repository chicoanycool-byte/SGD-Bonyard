import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { TIPO_EVAL, resultadoEval } from '@/lib/evaluaciones'
import { enviarEvaluaciones, cambiarEvaluador } from './actions'

type Campana = { id: string; nombre: string; anio: number; fecha_limite: string | null; estatus: string; origen: string }
type Asig = {
  id: string
  campana_id: string
  evaluado_nombre: string
  evaluado_puesto: string | null
  evaluador_id: string | null
  evaluador_nombre: string | null
  tipo: string
  estatus: string
  puntaje: number | null
  puntaje_max: number | null
  porcentaje: number | null
}

export default async function EvaluacionesPage({
  searchParams,
}: {
  searchParams: Promise<{ campana?: string; ok?: string; error?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const supabase = await createClient()
  const gestor = quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')
  const anioActual = new Date().getFullYear()

  const { data: camp } = await supabase
    .from('rrhh_eval_campanas')
    .select('id, nombre, anio, fecha_limite, estatus, origen')
    .order('anio', { ascending: false })
  const campanas = (camp ?? []) as Campana[]
  const sel = campanas.find((c) => c.id === sp.campana) ?? campanas[0]
  const yaEnviada = campanas.some((c) => c.anio === anioActual && c.origen === 'app')

  const { data: asigData } = sel
    ? await supabase
        .from('rrhh_eval_asignaciones')
        .select('id, campana_id, evaluado_nombre, evaluado_puesto, evaluador_id, evaluador_nombre, tipo, estatus, puntaje, puntaje_max, porcentaje')
        .eq('campana_id', sel.id)
        .order('evaluado_nombre')
    : { data: [] }
  const asigs = (asigData ?? []) as Asig[]

  const { data: pendData } = await supabase
    .from('rrhh_eval_asignaciones')
    .select('id, evaluado_nombre, evaluado_puesto, tipo, campana_id')
    .eq('evaluador_id', quien.id)
    .eq('estatus', 'pendiente')
  const mias = pendData ?? []

  const { data: usrData } = gestor
    ? await supabase.from('usuarios').select('id, nombre, puesto').eq('estatus', 'activo').order('nombre')
    : { data: [] }
  const usuarios = usrData ?? []

  const total = asigs.length
  const hechas = asigs.filter((a) => a.estatus === 'completada').length
  const prom = hechas > 0 ? asigs.filter((a) => a.porcentaje !== null).reduce((s, a) => s + Number(a.porcentaje), 0) / hechas : 0
  const sinEvaluador = asigs.filter((a) => a.estatus === 'pendiente' && !a.evaluador_id).length

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/evaluaciones">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-medium text-by-gray-dark">Evaluación del desempeño del personal (PRH-02)</p>
          {gestor && (
            <div className="flex gap-2">
              <Link href="/recursos-humanos/evaluaciones/seguimiento" className="rounded-md bg-gradient-to-r from-[#d99a1f] to-[#f0c05a] px-3 py-1.5 text-[12px] text-white">
                Seguimiento
              </Link>
              <Link href="/recursos-humanos/evaluaciones/dashboard" className="rounded-md bg-by-primary px-3 py-1.5 text-[12px] text-white">
                Ver dashboard
              </Link>
            </div>
          )}
        </div>

        {sp.ok && <div className="rounded-lg border border-[#3fae7a]/40 bg-[#e6f0ea] px-4 py-2.5 text-[12.5px] text-[#2f7a54]">{sp.ok}</div>}
        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        {mias.length > 0 && (
          <div className="rounded-xl border border-[#d99a1f]/40 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm">
            <p className="mb-2 text-[13px] font-semibold text-[#142e2b]">Tienes {mias.length} evaluación(es) por contestar</p>
            <div className="flex flex-col gap-2">
              {mias.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-black/5 bg-white px-3 py-2">
                  <div>
                    <p className="text-[13px] font-medium text-by-gray-dark">{m.evaluado_nombre}</p>
                    <p className="text-[11.5px] text-by-gray-light">
                      {m.evaluado_puesto ?? ''} · {TIPO_EVAL[m.tipo]}
                    </p>
                  </div>
                  <Link href={'/recursos-humanos/evaluaciones/' + m.id} className="rounded-md bg-by-accent px-3 py-1.5 text-[12px] text-white">
                    Contestar
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}

        {gestor && (
          <div className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
            <p className="text-[13px] font-semibold text-[#142e2b]">Enviar evaluaciones {anioActual}</p>
            {yaEnviada ? (
              <p className="mt-1 text-[12.5px] text-by-gray-light">Las evaluaciones de {anioActual} ya se enviaron. Abajo puedes ver el avance.</p>
            ) : (
              <form action={enviarEvaluaciones} className="mt-2 flex flex-wrap items-end gap-3">
                <input type="hidden" name="anio" value={anioActual} />
                <label className="flex flex-col gap-1 text-[12px] text-by-gray-light">
                  Fecha límite para contestar
                  <input type="date" name="fecha_limite" className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[13px] text-by-gray-dark" />
                </label>
                <button type="submit" className="rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-4 py-2 text-[13px] font-medium text-white shadow-sm">
                  Enviar evaluaciones
                </button>
                <p className="w-full text-[11.5px] text-by-gray-light">
                  Se asigna un evaluador a cada persona activa según la tabla de puestos a evaluar y a cada evaluador le llega un aviso en la app.
                </p>
              </form>
            )}
          </div>
        )}

        {campanas.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {campanas.map((c) => (
              <Link
                key={c.id}
                href={'/recursos-humanos/evaluaciones?campana=' + c.id}
                className={
                  'rounded-md px-3 py-1.5 text-[12px] ' +
                  (sel && c.id === sel.id ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')
                }
              >
                {c.nombre}
              </Link>
            ))}
          </div>
        )}

        {sel && gestor && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard titulo="Evaluaciones" valor={String(total)} detalle={sel.nombre} tono="teal" />
              <KpiCard titulo="Contestadas" valor={hechas + ' / ' + total} detalle={total > 0 ? Math.round((hechas / total) * 100) + '% de avance' : ''} tono="green" />
              <KpiCard titulo="Resultado promedio" valor={prom.toFixed(1) + '%'} detalle="de las contestadas" tono={prom >= 90 ? 'green' : prom >= 75 ? 'amber' : 'red'} />
              <KpiCard titulo="Sin evaluador" valor={String(sinEvaluador)} detalle="pendientes por asignar" tono={sinEvaluador > 0 ? 'red' : 'violet'} />
            </div>

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left">Evaluado</th>
                    <th className="px-3 py-2 text-left">Tipo</th>
                    <th className="px-3 py-2 text-left">Evaluador</th>
                    <th className="px-3 py-2 text-left">Estatus</th>
                    <th className="px-3 py-2 text-left">Resultado</th>
                  </tr>
                </thead>
                <tbody>
                  {asigs.map((a) => {
                    const r = a.porcentaje !== null ? resultadoEval(Number(a.porcentaje)) : null
                    return (
                      <tr key={a.id} className="border-t border-black/5">
                        <td className="px-3 py-2">
                          <p className="font-medium text-by-gray-dark">{a.evaluado_nombre}</p>
                          <p className="text-[11px] text-by-gray-light">{a.evaluado_puesto ?? ''}</p>
                        </td>
                        <td className="px-3 py-2 text-by-gray-light">{TIPO_EVAL[a.tipo]}</td>
                        <td className="px-3 py-2">
                          {a.estatus === 'pendiente' ? (
                            <form action={cambiarEvaluador} className="flex items-center gap-1">
                              <input type="hidden" name="asignacion_id" value={a.id} />
                              <select name="evaluador_id" defaultValue={a.evaluador_id ?? ''} className="max-w-[170px] rounded-md border border-black/10 bg-white px-1.5 py-1 text-[12px]">
                                <option value="">{a.evaluador_nombre ? a.evaluador_nombre + ' (sin usuario)' : 'Sin asignar'}</option>
                                {usuarios.map((u) => (
                                  <option key={u.id} value={u.id}>
                                    {u.nombre}
                                  </option>
                                ))}
                              </select>
                              <button type="submit" className="rounded-md border border-by-accent px-2 py-1 text-[11px] text-by-accent">
                                Asignar
                              </button>
                            </form>
                          ) : (
                            <span className="text-by-gray-light">{a.evaluador_nombre}</span>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {a.estatus === 'completada' ? (
                            <span className="rounded-full bg-[#e6f0ea] px-2 py-0.5 text-[11px] text-[#2f7a54]">Contestada</span>
                          ) : (
                            <Link href={'/recursos-humanos/evaluaciones/' + a.id} className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">
                              Pendiente · capturar
                            </Link>
                          )}
                        </td>
                        <td className="px-3 py-2">
                          {r && a.puntaje !== null ? (
                            <Link href={'/recursos-humanos/evaluaciones/' + a.id} className={'rounded-full px-2 py-0.5 text-[11px] ' + r.chip}>
                              {a.puntaje}/{a.puntaje_max} · {Number(a.porcentaje).toFixed(1)}% · {r.label}
                            </Link>
                          ) : (
                            <span className="text-by-gray-light">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {campanas.length === 0 && !gestor && mias.length === 0 && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">No tienes evaluaciones pendientes.</div>
        )}
      </div>
    </AppShell>
  )
}
