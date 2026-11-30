'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const VOLVER = '/recursos-humanos/evaluaciones/seguimiento'

async function gestor() {
  const quien = await requerirUsuario()
  const puede = quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')
  if (!puede) throw new Error('No tienes permiso.')
  return quien
}

function txt(fd: FormData, campo: string) {
  const v = String(fd.get(campo) ?? '').trim()
  return v === '' ? null : v
}

// PRH-02 pasos 5, 7 y 8: acciones y capacitación por cada aspecto con 1 o 2; RRHH le da seguimiento y la cierra
export async function guardarAccion(fd: FormData) {
  const quien = await gestor()
  const supabase = await createClient()
  const id = String(fd.get('id') ?? '')
  const volver = String(fd.get('volver') ?? VOLVER)
  const accion = txt(fd, 'accion')
  const estatus = ['abierta', 'en_proceso', 'cerrada'].includes(String(fd.get('estatus'))) ? String(fd.get('estatus')) : 'abierta'
  const respId = txt(fd, 'responsable_id')
  const requiereCap = fd.get('requiere_capacitacion') === 'on'
  const capacitacion = txt(fd, 'capacitacion')
  const comentario = txt(fd, 'comentario_cierre')

  if (estatus !== 'abierta' && !accion) redirect(volver + '?error=' + encodeURIComponent('Captura la acción antes de iniciarla o cerrarla.'))
  if (estatus === 'cerrada' && !comentario) redirect(volver + '?error=' + encodeURIComponent('Para cerrar la acción captura el comentario de cierre.'))

  const { data: previa } = await supabase
    .from('rrhh_eval_acciones')
    .select('responsable_id, asignacion_id, estatus')
    .eq('id', id)
    .single()
  if (!previa) redirect(volver + '?error=' + encodeURIComponent('No se encontró la acción.'))

  let respNombre: string | null = null
  if (respId) {
    const { data: u } = await supabase.from('usuarios').select('nombre').eq('id', respId).single()
    respNombre = u?.nombre ?? null
  }

  const { error } = await supabase
    .from('rrhh_eval_acciones')
    .update({
      accion,
      responsable_id: respId,
      responsable_nombre: respNombre,
      fecha_compromiso: txt(fd, 'fecha_compromiso'),
      requiere_capacitacion: requiereCap,
      capacitacion: requiereCap ? capacitacion : null,
      estatus,
      comentario_cierre: estatus === 'cerrada' ? comentario : comentario,
      cerrada_en: estatus === 'cerrada' ? (previa.estatus === 'cerrada' ? undefined : new Date().toISOString()) : null,
      cerrada_por: estatus === 'cerrada' ? quien.id : null,
    })
    .eq('id', id)
  if (error) redirect(volver + '?error=' + encodeURIComponent(error.message))

  if (respId && respId !== previa.responsable_id && estatus !== 'cerrada') {
    const { data: a } = await supabase.from('rrhh_eval_asignaciones').select('evaluado_nombre').eq('id', previa.asignacion_id).single()
    await supabase.from('notificaciones').insert({
      usuario_id: respId,
      tipo: 'sistema',
      mensaje: 'Se te asignó una acción de mejora de la evaluación del desempeño de ' + (a?.evaluado_nombre ?? '') + ': ' + (accion ?? 'por definir') + '.',
      referencia_id: previa.asignacion_id,
      leido: false,
    })
  }

  revalidatePath(VOLVER)
  redirect(volver + '?ok=' + encodeURIComponent('Acción guardada.'))
}

// FRH-19 Retroalimentación de evaluación de desempeño
export async function guardarRetro(fd: FormData) {
  const quien = await gestor()
  const supabase = await createClient()
  const asignacionId = String(fd.get('asignacion_id') ?? '')
  const volver = String(fd.get('volver') ?? VOLVER)
  const { error } = await supabase.from('rrhh_eval_retro').upsert(
    {
      asignacion_id: asignacionId,
      fecha: txt(fd, 'fecha'),
      fortalezas: txt(fd, 'fortalezas'),
      areas_oportunidad: txt(fd, 'areas_oportunidad'),
      acciones_mejora: txt(fd, 'acciones_mejora'),
      comentarios_colaborador: txt(fd, 'comentarios_colaborador'),
      firma_colaborador: fd.get('firma_colaborador') === 'on',
      firma_evaluador: fd.get('firma_evaluador') === 'on',
      firma_rrhh: fd.get('firma_rrhh') === 'on',
      actualizado_por: quien.id,
      actualizado_en: new Date().toISOString(),
    },
    { onConflict: 'asignacion_id' }
  )
  if (error) redirect(volver + '?error=' + encodeURIComponent(error.message))
  revalidatePath(VOLVER)
  redirect(volver + '?ok=' + encodeURIComponent('Retroalimentación guardada.'))
}
