import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { TIPO_EVAL, resultadoEval } from '@/lib/evaluaciones'
import { guardarAccion, guardarRetro } from './actions'

const RUTA = '/recursos-humanos/evaluaciones/seguimiento'

type Uno<T> = T | T[] | null
type Accion = {
  id: string
  asignacion_id: string
  calificacion: number
  accion: string | null
  responsable_id: string | null
  responsable_nombre: string | null
  fecha_compromiso: string | null
  requiere_capacitacion: boolean
  capacitacion: string | null
  estatus: string
  comentario_cierre: string | null
  aspecto: Uno<{ nombre: string; orden: number }>
}
type Asig = {
  id: string
  evaluado_nombre: string
  evaluado_puesto: string | null
  evaluador_nombre: string | null
  tipo: string
  porcentaje: number | null
  puntaje: number | null
  puntaje_max: number | null
}
type Retro = {
  asignacion_id: string
  fecha: string | null
  fortalezas: string | null
  areas_oportunidad: string | null
  acciones_mejora: string | null
  comentarios_colaborador: string | null
  firma_colaborador: boolean
  firma_evaluador: boolean
  firma_rrhh: boolean
}

function uno<T>(x: Uno<T>): T | null {
  return Array.isArray(x) ? (x[0] ?? null) : x
}

const ESTATUS: Record<string, string> = { abierta: 'Abierta', en_proceso: 'En proceso', cerrada: 'Cerrada' }
const CHIP: Record<string, string> = {
  abierta: 'bg-red-50 text-red-600',
  en_proceso: 'bg-amber-50 text-amber-700',
  cerrada: 'bg-[#e6f0ea] text-[#2f7a54]',
}

export default async function SeguimientoPage({
  searchParams,
}: {
  searchParams: Promise<{ campana?: string; ver?: string; ok?: string; error?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const gestor = quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')

  if (!gestor) {
    return (
      <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo={RUTA}>
        <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">
          El seguimiento de evaluaciones es solo para Recursos Humanos y el Coordinador del SGI.
        </div>
      </AppShell>
    )
  }

  const supabase = await createClient()
  const { data: camp } = await supabase.from('rrhh_eval_campanas').select('id, nombre, anio').order('anio', { ascending: false })
  const campanas = camp ?? []
  const sel = campanas.find((c) => c.id === sp.campana) ?? campanas[0]
  const verTodas = sp.ver === 'todas'
  const volver = RUTA + (sel ? '?campana=' + sel.id + (verTodas ? '&ver=todas' : '') : '')

  const { data: aData } = sel
    ? await supabase
        .from('rrhh_eval_asignaciones')
        .select('id, evaluado_nombre, evaluado_puesto, evaluador_nombre, tipo, porcentaje, puntaje, puntaje_max')
        .eq('campana_id', sel.id)
        .eq('estatus', 'completada')
        .order('evaluado_nombre')
    : { data: [] }
  const asigs = (aData ?? []) as Asig[]
  const ids = asigs.map((a) => a.id)

  const { data: acData } = ids.length
    ? await supabase
        .from('rrhh_eval_acciones')
        .select('id, asignacion_id, calificacion, accion, responsable_id, responsable_nombre, fecha_compromiso, requiere_capacitacion, capacitacion, estatus, comentario_cierre, aspecto:rrhh_eval_aspectos(nombre, orden)')
        .in('asignacion_id', ids)
    : { data: [] }
  const acciones = (acData ?? []) as unknown as Accion[]

  const { data: rData } = ids.length ? await supabase.from('rrhh_eval_retro').select('*').in('asignacion_id', ids) : { data: [] }
  const retros = new Map(((rData ?? []) as Retro[]).map((r) => [r.asignacion_id, r]))

  const { data: uData } = await supabase.from('usuarios').select('id, nombre').eq('estatus', 'activo').order('nombre')
  const usuarios = uData ?? []

  const hoy = new Date().toISOString().slice(0, 10)
  const vencida = (a: Accion) => a.estatus !== 'cerrada' && !!a.fecha_compromiso && a.fecha_compromiso < hoy
  const abiertas = acciones.filter((a) => a.estatus === 'abierta').length
  const proceso = acciones.filter((a) => a.estatus === 'en_proceso').length
  const vencidas = acciones.filter(vencida).length
  const cerradas = acciones.filter((a) => a.estatus === 'cerrada').length
  const conAcciones = new Set(acciones.map((x) => x.asignacion_id))
  const sinRetro = asigs.filter((a) => conAcciones.has(a.id)).filter((a) => {
    const r = retros.get(a.id)
    return !(r && r.firma_colaborador && r.firma_evaluador && r.firma_rrhh)
  }).length

  const personas = asigs.filter((a) => {
    if (!conAcciones.has(a.id)) return false
    if (verTodas) return true
    const r = retros.get(a.id)
    const retroCompleta = r && r.firma_colaborador && r.firma_evaluador && r.firma_rrhh
    const abierta = acciones.some((x) => x.asignacion_id === a.id && x.estatus !== 'cerrada')
    return abierta || !retroCompleta
  })

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo={RUTA}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-medium text-by-gray-dark">Seguimiento de evaluaciones (PRH-02 pasos 5 a 8)</p>
          <div className="flex flex-wrap gap-2">
            {campanas.map((c) => (
              <Link
                key={c.id}
                href={RUTA + '?campana=' + c.id}
                className={'rounded-md px-3 py-1.5 text-[12px] ' + (sel && c.id === sel.id ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')}
              >
                {c.anio}
              </Link>
            ))}
            <Link
              href={RUTA + '?' + (sel ? 'campana=' + sel.id + '&' : '') + (verTodas ? '' : 'ver=todas')}
              className="rounded-md bg-white px-3 py-1.5 text-[12px] text-by-gray-light"
            >
              {verTodas ? 'Ver solo pendientes' : 'Ver también las cerradas'}
            </Link>
          </div>
        </div>

        {sp.ok && <div className="rounded-lg border border-[#3fae7a]/40 bg-[#e6f0ea] px-4 py-2.5 text-[12.5px] text-[#2f7a54]">{sp.ok}</div>}
        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
          <KpiCard titulo="Abiertas" valor={String(abiertas)} detalle="sin acción en proceso" tono={abiertas > 0 ? 'red' : 'dark'} />
          <KpiCard titulo="En proceso" valor={String(proceso)} tono="amber" />
          <KpiCard titulo="Vencidas" valor={String(vencidas)} detalle="pasó la fecha compromiso" tono={vencidas > 0 ? 'red' : 'violet'} />
          <KpiCard titulo="Cerradas" valor={String(cerradas)} tono="green" />
          <KpiCard titulo="FRH-19 pendientes" valor={String(sinRetro)} detalle="sin las 3 firmas" tono="teal" />
        </div>

        {personas.length === 0 && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">No hay evaluaciones que requieran seguimiento.</div>
        )}

        {personas.map((p) => {
          const lista = acciones.filter((x) => x.asignacion_id === p.id).sort((a, b) => (uno(a.aspecto)?.orden ?? 0) - (uno(b.aspecto)?.orden ?? 0))
          const r = retros.get(p.id)
          const res = p.porcentaje !== null ? resultadoEval(Number(p.porcentaje)) : null
          return (
            <div key={p.id} className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[14px] font-semibold text-[#142e2b]">{p.evaluado_nombre}</p>
                  <p className="text-[11.5px] text-by-gray-light">
                    {p.evaluado_puesto ?? ''} · {TIPO_EVAL[p.tipo]} · Evaluó: {p.evaluador_nombre ?? ''}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {res && p.puntaje !== null && (
                    <span className={'rounded-full px-2 py-0.5 text-[11px] ' + res.chip}>
                      {p.puntaje}/{p.puntaje_max} · {Number(p.porcentaje).toFixed(1)}% · {res.label}
                    </span>
                  )}
                  <Link href={'/recursos-humanos/evaluaciones/' + p.id} className="text-[12px] text-by-accent">
                    Ver evaluación
                  </Link>
                </div>
              </div>

              {lista.length > 0 && (
                <div className="mt-3 flex flex-col gap-3">
                  <p className="text-[12px] font-semibold text-amber-700">Aspectos con 1 o 2: definir acción y capacitación</p>
                  {lista.map((a) => (
                    <form key={a.id} action={guardarAccion} className="rounded-lg border border-black/10 bg-[#fafcfc] p-3">
                      <input type="hidden" name="id" value={a.id} />
                      <input type="hidden" name="volver" value={volver} />
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span className="text-[12.5px] font-medium text-by-gray-dark">
                          {uno(a.aspecto)?.nombre} ({a.calificacion})
                        </span>
                        <span className={'rounded-full px-2 py-0.5 text-[11px] ' + CHIP[a.estatus]}>{ESTATUS[a.estatus]}</span>
                        {vencida(a) && <span className="rounded-full bg-red-600 px-2 py-0.5 text-[11px] text-white">Vencida</span>}
                      </div>
                      <div className="grid gap-2 md:grid-cols-2">
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light md:col-span-2">
                          Acción de mejora
                          <textarea name="accion" rows={2} defaultValue={a.accion ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                        </label>
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                          Responsable
                          <select name="responsable_id" defaultValue={a.responsable_id ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark">
                            <option value="">Sin asignar</option>
                            {usuarios.map((u) => (
                              <option key={u.id} value={u.id}>
                                {u.nombre}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                          Fecha compromiso
                          <input type="date" name="fecha_compromiso" defaultValue={a.fecha_compromiso ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                        </label>
                        <label className="flex items-center gap-2 text-[12px] text-by-gray-dark">
                          <input type="checkbox" name="requiere_capacitacion" defaultChecked={a.requiere_capacitacion} />
                          Requiere capacitación
                        </label>
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                          Capacitación necesaria
                          <input name="capacitacion" defaultValue={a.capacitacion ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                        </label>
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                          Estatus
                          <select name="estatus" defaultValue={a.estatus} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark">
                            <option value="abierta">Abierta</option>
                            <option value="en_proceso">En proceso</option>
                            <option value="cerrada">Cerrada</option>
                          </select>
                        </label>
                        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                          Comentario de cierre (obligatorio al cerrar)
                          <input name="comentario_cierre" defaultValue={a.comentario_cierre ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                        </label>
                      </div>
                      <button type="submit" className="mt-2 rounded-md bg-by-accent px-3 py-1.5 text-[12px] text-white">
                        Guardar acción
                      </button>
                    </form>
                  ))}
                </div>
              )}

              <details className="mt-3 rounded-lg border border-[#2296ad]/30 bg-[#2296ad]/5 p-3" open={!!r && !(r.firma_colaborador && r.firma_evaluador && r.firma_rrhh)}>
                <summary className="cursor-pointer text-[12.5px] font-semibold text-[#142e2b]">
                  FRH-19 Retroalimentación de evaluación de desempeño ·{' '}
                  {r && r.firma_colaborador && r.firma_evaluador && r.firma_rrhh ? 'Firmada' : r ? 'Faltan firmas' : 'Pendiente'}
                </summary>
                <form action={guardarRetro} className="mt-3 grid gap-2 md:grid-cols-2">
                  <input type="hidden" name="asignacion_id" value={p.id} />
                  <input type="hidden" name="volver" value={volver} />
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Fecha de retroalimentación
                    <input type="date" name="fecha" defaultValue={r?.fecha ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                  </label>
                  <span />
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Fortalezas
                    <textarea name="fortalezas" rows={2} defaultValue={r?.fortalezas ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Áreas de oportunidad
                    <textarea name="areas_oportunidad" rows={2} defaultValue={r?.areas_oportunidad ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Acciones de mejora
                    <textarea name="acciones_mejora" rows={2} defaultValue={r?.acciones_mejora ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Comentarios del colaborador
                    <textarea name="comentarios_colaborador" rows={2} defaultValue={r?.comentarios_colaborador ?? ''} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark" />
                  </label>
                  <div className="flex flex-wrap items-center gap-4 text-[12px] text-by-gray-dark md:col-span-2">
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="firma_colaborador" defaultChecked={r?.firma_colaborador} /> Firma del colaborador
                    </label>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="firma_evaluador" defaultChecked={r?.firma_evaluador} /> Firma del evaluador
                    </label>
                    <label className="flex items-center gap-1">
                      <input type="checkbox" name="firma_rrhh" defaultChecked={r?.firma_rrhh} /> Firma de RRHH
                    </label>
                  </div>
                  <div className="md:col-span-2">
                    <button type="submit" className="rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-4 py-1.5 text-[12px] text-white">
                      Guardar retroalimentación
                    </button>
                  </div>
                </form>
              </details>
            </div>
          )
        })}
      </div>
    </AppShell>
  )
}
