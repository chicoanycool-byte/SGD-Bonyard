'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const RUTA = '/recursos-humanos/formacion'

function volver(tipo: 'ok' | 'error', msg: string, vista: string): never {
  redirect(RUTA + '?vista=' + vista + '&' + tipo + '=' + encodeURIComponent(msg))
}

function txt(fd: FormData, campo: string) {
  return String(fd.get(campo) ?? '').trim()
}

export async function registrarFormacion(fd: FormData) {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const { data: gestor } = await supabase.rpc('rrhh_es_gestor')
  if (gestor !== true) volver('error', 'Solo RRHH o el Coordinador del SGI registra capacitaciones.', 'personas')

  const empleado = txt(fd, 'empleado_id')
  const curso = txt(fd, 'curso_id')
  const fecha = txt(fd, 'fecha')
  if (!empleado || !curso || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) volver('error', 'Elige la persona, el curso y la fecha.', 'personas')

  const { error } = await supabase.from('rrhh_formacion_registros').upsert(
    {
      empleado_id: empleado,
      curso_id: curso,
      fecha,
      instructor: txt(fd, 'instructor') || null,
      observaciones: txt(fd, 'observaciones') || null,
      registrado_por: quien.id,
    },
    { onConflict: 'empleado_id,curso_id,fecha' },
  )
  if (error) volver('error', 'No se pudo guardar: ' + error.message, 'personas')
  revalidatePath(RUTA)
  volver('ok', 'Capacitación registrada.', 'personas')
}

export type EstadoReg = { ok?: boolean; error?: string; mensaje?: string }

export async function registrarFormacionVarios(_prev: EstadoReg, fd: FormData): Promise<EstadoReg> {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const { data: gestor } = await supabase.rpc('rrhh_es_gestor')
  if (gestor !== true) return { error: 'Solo RRHH o el Coordinador del SGI registra capacitaciones.' }

  const curso = txt(fd, 'curso_id')
  const fecha = txt(fd, 'fecha')
  const ids = fd.getAll('empleado_id').map((x) => String(x)).filter(Boolean)
  if (!curso || ids.length === 0 || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return { error: 'Elige el curso, al menos una persona y la fecha.' }

  const filas = ids.map((empleado_id) => ({
    empleado_id,
    curso_id: curso,
    fecha,
    instructor: txt(fd, 'instructor') || null,
    evidencia: txt(fd, 'evidencia') || null,
    observaciones: txt(fd, 'observaciones') || null,
    registrado_por: quien.id,
  }))
  const { error } = await supabase.from('rrhh_formacion_registros').upsert(filas, { onConflict: 'empleado_id,curso_id,fecha' })
  if (error) return { error: 'No se pudo guardar: ' + error.message }
  revalidatePath(RUTA)
  return { ok: true, mensaje: 'Listo: ' + ids.length + (ids.length === 1 ? ' registro guardado.' : ' registros guardados.') }
}
