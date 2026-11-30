'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

function esGestor(quien: { rol: string; puesto: string | null }) {
  return quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')
}

// Botón "Enviar evaluaciones" (PRH-02): crea la campaña, asigna evaluadores y les manda el aviso
export async function enviarEvaluaciones(fd: FormData) {
  const quien = await requerirUsuario()
  if (!esGestor(quien)) throw new Error('No tienes permiso para enviar evaluaciones.')
  const anio = Number(fd.get('anio')) || new Date().getFullYear()
  const limite = String(fd.get('fecha_limite') ?? '').trim() || null
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('rrhh_eval_enviar', { p_anio: anio, p_fecha_limite: limite })
  if (error) redirect('/recursos-humanos/evaluaciones?error=' + encodeURIComponent(error.message))
  const r = data as { asignaciones: number; sin_evaluador: number; sin_regla: string[] }
  revalidatePath('/recursos-humanos/evaluaciones')
  redirect(
    '/recursos-humanos/evaluaciones?ok=' +
      encodeURIComponent(
        'Se enviaron ' + r.asignaciones + ' evaluaciones.' +
          (r.sin_evaluador > 0 ? ' ' + r.sin_evaluador + ' no tienen evaluador con usuario; asígnalo abajo.' : '') +
          (r.sin_regla && r.sin_regla.length > 0 ? ' Sin regla de evaluador: ' + r.sin_regla.join(', ') + '.' : '')
      )
  )
}

// El evaluador contesta (o RRHH / Coordinador del SGI captura en nombre de quien no tiene usuario)
export async function guardarEvaluacion(fd: FormData) {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const id = String(fd.get('asignacion_id') ?? '')
  const volver = '/recursos-humanos/evaluaciones/' + id

  const { data: asig } = await supabase
    .from('rrhh_eval_asignaciones')
    .select('id, tipo, estatus, evaluador_id')
    .eq('id', id)
    .single()
  if (!asig) throw new Error('No se encontró la evaluación.')
  if (asig.estatus !== 'pendiente') throw new Error('Esta evaluación ya fue contestada.')
  if (asig.evaluador_id !== quien.id && !esGestor(quien)) throw new Error('No eres el evaluador asignado.')

  const { data: aspectos } = await supabase
    .from('rrhh_eval_aspectos')
    .select('id, nombre')
    .eq('tipo', asig.tipo)
    .order('orden')
  const lista = aspectos ?? []

  const filas: { asignacion_id: string; aspecto_id: string; calificacion: number }[] = []
  for (const a of lista) {
    const c = Number(fd.get('cal_' + a.id))
    if (!(c >= 1 && c <= 4)) redirect(volver + '?error=' + encodeURIComponent('Falta calificar: ' + a.nombre))
    filas.push({ asignacion_id: id, aspecto_id: a.id, calificacion: c })
  }

  const { error: e1 } = await supabase.from('rrhh_eval_respuestas').insert(filas)
  if (e1) redirect(volver + '?error=' + encodeURIComponent(e1.message))

  const puntaje = filas.reduce((s, f) => s + f.calificacion, 0)
  const max = filas.length * 4
  const { error: e2 } = await supabase
    .from('rrhh_eval_asignaciones')
    .update({
      estatus: 'completada',
      fecha_evaluacion: new Date().toISOString(),
      puntaje,
      puntaje_max: max,
      porcentaje: Math.round((puntaje / max) * 10000) / 100,
      aspectos_mejorar: String(fd.get('aspectos_mejorar') ?? '').trim() || null,
      acciones: String(fd.get('acciones') ?? '').trim() || null,
      capturada_por: quien.id,
    })
    .eq('id', id)
  if (e2) redirect(volver + '?error=' + encodeURIComponent(e2.message))

  revalidatePath('/recursos-humanos/evaluaciones')
  redirect('/recursos-humanos/evaluaciones?ok=' + encodeURIComponent('Evaluación guardada.'))
}

// RRHH cambia o asigna el evaluador de una evaluación pendiente y le avisa
export async function cambiarEvaluador(fd: FormData) {
  const quien = await requerirUsuario()
  if (!esGestor(quien)) throw new Error('No tienes permiso.')
  const id = String(fd.get('asignacion_id') ?? '')
  const uid = String(fd.get('evaluador_id') ?? '')
  if (!id || !uid) return
  const supabase = await createClient()
  const { data: u } = await supabase.from('usuarios').select('id, nombre').eq('id', uid).single()
  if (!u) throw new Error('Usuario no encontrado.')
  const { data: a } = await supabase
    .from('rrhh_eval_asignaciones')
    .update({ evaluador_id: u.id, evaluador_nombre: u.nombre })
    .eq('id', id)
    .eq('estatus', 'pendiente')
    .select('campana_id, evaluado_nombre')
    .single()
  if (a) {
    await supabase.from('notificaciones').insert({
      usuario_id: u.id,
      tipo: 'sistema',
      mensaje: 'Se te asignó la evaluación del desempeño de ' + a.evaluado_nombre + '. Entra a Recursos Humanos > Evaluación del desempeño.',
      referencia_id: a.campana_id,
      leido: false,
    })
  }
  revalidatePath('/recursos-humanos/evaluaciones')
  redirect('/recursos-humanos/evaluaciones?ok=' + encodeURIComponent('Evaluador actualizado.'))
}
