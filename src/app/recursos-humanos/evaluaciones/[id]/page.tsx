import Link from 'next/link'
import { notFound } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { TIPO_EVAL, NIVELES, resultadoEval } from '@/lib/evaluaciones'
import { guardarEvaluacion } from '../actions'

const MARCA: Record<number, string> = {
  4: 'has-[:checked]:border-[#3fae7a] has-[:checked]:bg-[#e6f0ea]',
  3: 'has-[:checked]:border-[#2296ad] has-[:checked]:bg-[#e3f3f7]',
  2: 'has-[:checked]:border-[#d99a1f] has-[:checked]:bg-amber-50',
  1: 'has-[:checked]:border-[#c94f4f] has-[:checked]:bg-red-50',
}

export default async function EvaluacionPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ error?: string }>
}) {
  const quien = await requerirUsuario()
  const { id } = await params
  const sp = await searchParams
  const supabase = await createClient()
  const gestor = quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')

  const { data: a } = await supabase.from('rrhh_eval_asignaciones').select('*').eq('id', id).single()
  if (!a) notFound()

  const { data: asp } = await supabase
    .from('rrhh_eval_aspectos')
    .select('id, orden, nombre, nivel4, nivel3, nivel2, nivel1')
    .eq('tipo', a.tipo)
    .order('orden')
  const aspectos = asp ?? []

  const { data: resp } = await supabase.from('rrhh_eval_respuestas').select('aspecto_id, calificacion').eq('asignacion_id', id)
  const cal = new Map((resp ?? []).map((r) => [r.aspecto_id as string, r.calificacion as number]))

  const pendiente = a.estatus === 'pendiente'
  const puedeContestar = pendiente && (a.evaluador_id === quien.id || gestor)
  const res = a.porcentaje !== null ? resultadoEval(Number(a.porcentaje)) : null
  const bajos = aspectos.filter((x) => (cal.get(x.id) ?? 4) <= 2)

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/evaluaciones">
      <div className="flex max-w-4xl flex-col gap-4">
        <Link href="/recursos-humanos/evaluaciones" className="text-[12px] text-by-accent">
          ← Volver a evaluaciones
        </Link>

        <div className="rounded-xl bg-gradient-to-br from-[#142e2b] to-[#2d5a52] p-4 text-white shadow-sm">
          <p className="text-[11px] uppercase tracking-wide text-white/80">{TIPO_EVAL[a.tipo]} · FRH-04 Concentrado de evaluaciones de desempeño</p>
          <p className="mt-1 text-[20px] font-semibold">{a.evaluado_nombre}</p>
          <p className="text-[12.5px] text-white/85">
            {a.evaluado_puesto ?? ''} · Evalúa: {a.evaluador_nombre ?? 'Sin asignar'}
          </p>
          {!pendiente && res && a.puntaje !== null && (
            <p className="mt-2 text-[13px]">
              Resultado: <b>{a.puntaje}/{a.puntaje_max}</b> · {Number(a.porcentaje).toFixed(1)}% · {res.label}
            </p>
          )}
        </div>

        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        {!pendiente && bajos.length > 0 && (
          <div className="rounded-xl border border-[#d99a1f]/40 bg-amber-50 p-4 text-[12.5px] text-amber-800">
            <p className="font-semibold">Aspectos calificados con 1 o 2: definir acciones y necesidades de capacitación con el jefe del área (PRH-02)</p>
            <ul className="mt-1 list-disc pl-5">
              {bajos.map((b) => (
                <li key={b.id}>
                  {b.nombre} ({cal.get(b.id)})
                </li>
              ))}
            </ul>
          </div>
        )}

        {pendiente && !puedeContestar && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">Esta evaluación está pendiente y no tienes permiso para contestarla.</div>
        )}

        <form action={guardarEvaluacion} className="flex flex-col gap-3">
          <input type="hidden" name="asignacion_id" value={id} />
          {aspectos.map((x, i) => {
            const niveles: [number, string][] = [
              [4, x.nivel4],
              [3, x.nivel3],
              [2, x.nivel2],
              [1, x.nivel1],
            ]
            return (
              <div key={x.id} className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
                <p className="mb-2 text-[13px] font-semibold text-[#142e2b]">
                  {i + 1}. {x.nombre}
                </p>
                <div className="flex flex-col gap-2">
                  {niveles.map(([n, txt]) => {
                    const marcado = cal.get(x.id) === n
                    return (
                      <label
                        key={n}
                        className={
                          'flex items-start gap-2 rounded-lg border px-3 py-2 text-[12.5px] ' +
                          (puedeContestar ? 'cursor-pointer border-black/10 ' + MARCA[n] : marcado ? NIVELES[n].activo : 'border-black/5 opacity-60')
                        }
                      >
                        {puedeContestar ? (
                          <input type="radio" name={'cal_' + x.id} value={n} required className="mt-1" />
                        ) : (
                          <span className={'mt-0.5 rounded px-1.5 text-[11px] font-semibold ' + (marcado ? NIVELES[n].chip : 'bg-black/5 text-by-gray-light')}>{n}</span>
                        )}
                        <span>
                          <b className="text-by-gray-dark">{NIVELES[n].label}.</b> {txt}
                        </span>
                      </label>
                    )
                  })}
                </div>
              </div>
            )
          })}

          {puedeContestar && (
            <div className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
              <label className="flex flex-col gap-1 text-[12.5px] text-by-gray-light">
                Aspectos a mejorar (opcional)
                <textarea name="aspectos_mejorar" rows={2} className="rounded-md border border-black/10 px-2 py-1.5 text-[13px] text-by-gray-dark" />
              </label>
              <label className="mt-3 flex flex-col gap-1 text-[12.5px] text-by-gray-light">
                Acciones a tomar (opcional)
                <textarea name="acciones" rows={2} className="rounded-md border border-black/10 px-2 py-1.5 text-[13px] text-by-gray-dark" />
              </label>
              <button type="submit" className="mt-4 rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-5 py-2 text-[13px] font-medium text-white shadow-sm">
                Enviar evaluación
              </button>
            </div>
          )}

          {!pendiente && (a.aspectos_mejorar || a.acciones) && (
            <div className="rounded-xl border border-black/5 bg-white p-4 text-[12.5px] text-by-gray-dark shadow-sm">
              {a.aspectos_mejorar && (
                <p>
                  <b>Aspectos a mejorar:</b> {a.aspectos_mejorar}
                </p>
              )}
              {a.acciones && (
                <p className="mt-1">
                  <b>Acciones:</b> {a.acciones}
                </p>
              )}
            </div>
          )}
        </form>
      </div>
    </AppShell>
  )
}
