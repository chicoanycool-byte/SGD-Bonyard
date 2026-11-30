'use server'

import { revalidatePath } from 'next/cache'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

async function validarPermiso() {
  const quien = await requerirUsuario()
  const puesto = (quien.puesto ?? '').toLowerCase()
  const puede = quien.rol === 'coordinador_sgi' || puesto.startsWith('coordinador de rrhh')
  if (!puede) throw new Error('No tienes permiso para editar la plantilla.')
  return quien
}

function texto(fd: FormData, campo: string) {
  const v = String(fd.get(campo) ?? '').trim()
  return v === '' ? null : v
}

function normalizar(s: string) {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

export async function guardarEmpleado(fd: FormData) {
  await validarPermiso()
  const supabase = await createClient()

  const id = texto(fd, 'id')
  const nombre = texto(fd, 'nombre')
  const puesto = texto(fd, 'puesto')
  const fechaAlta = texto(fd, 'fecha_alta')
  const fechaBaja = texto(fd, 'fecha_baja')
  let estatus = texto(fd, 'estatus') === 'Baja' ? 'Baja' : 'Alta'

  if (!nombre) throw new Error('Captura el nombre.')
  if (!puesto) throw new Error('Captura el puesto.')
  if (fechaBaja) estatus = 'Baja'
  if (estatus === 'Baja' && !fechaBaja) throw new Error('Para una baja captura la fecha de baja.')
  if (estatus === 'Alta' && !fechaAlta) throw new Error('Captura la fecha de alta.')

  // Liga automática con el catálogo de puestos del SGD
  const { data: catalogo } = await supabase.from('puestos').select('id, nombre')
  const buscado = normalizar(puesto)
  const puestoId = (catalogo ?? []).find((p) => normalizar(p.nombre as string) === buscado)?.id ?? null

  const registro = {
    nombre: nombre.replace(/\s+/g, ' ').toUpperCase(),
    puesto,
    puesto_id: puestoId,
    empresa: texto(fd, 'empresa'),
    fecha_alta: fechaAlta,
    fecha_baja: fechaBaja,
    estatus,
    escolaridad: texto(fd, 'escolaridad'),
    observaciones: null,
    actualizado_en: new Date().toISOString(),
  }

  const { error } = id
    ? await supabase.from('rrhh_empleados').update(registro).eq('id', id)
    : await supabase.from('rrhh_empleados').insert(registro)
  if (error) throw new Error('No se pudo guardar: ' + error.message)

  revalidatePath('/recursos-humanos/plantilla')
  revalidatePath('/recursos-humanos/rotacion')
  revalidatePath('/indicadores')
}

export async function guardarPuestoAutorizado(fd: FormData) {
  await validarPermiso()
  const supabase = await createClient()

  const puesto = texto(fd, 'puesto')
  const autorizado = Number(fd.get('autorizado'))
  const estatusPuesto = texto(fd, 'estatus_puesto') === 'Pausado' ? 'Pausado' : 'Autorizado'

  if (!puesto) throw new Error('Captura el puesto.')
  if (!Number.isInteger(autorizado) || autorizado < 0) throw new Error('La cantidad autorizada debe ser un número entero.')

  const { data: catalogo } = await supabase.from('puestos').select('id, nombre')
  const buscado = normalizar(puesto)
  const puestoId = (catalogo ?? []).find((p) => normalizar(p.nombre as string) === buscado)?.id ?? null

  const { error } = await supabase
    .from('rrhh_plantilla_autorizada')
    .upsert(
      { puesto, puesto_id: puestoId, autorizado, estatus_puesto: estatusPuesto, actualizado_en: new Date().toISOString() },
      { onConflict: 'puesto' }
    )
  if (error) throw new Error('No se pudo guardar: ' + error.message)

  revalidatePath('/recursos-humanos/plantilla')
  revalidatePath('/indicadores')
}
