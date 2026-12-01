'use server'

import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const PUESTOS = ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento']

async function contexto() {
  const quien = await requerirUsuario()
  if (!PUESTOS.includes(quien.puesto ?? '')) throw new Error('No autorizado.')
  return { quien, supabase: await createClient() }
}

const hoy = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
const esFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
const falla = (e: { message: string } | null) => {
  if (e) throw new Error('No se pudo guardar: ' + e.message)
}

// ---------- FMT-02 Bitácora de mantenimiento ----------
const CAMPOS_BITACORA = ['fecha', 'equipo', 'descripcion', 'tipo', 'proveedor', 'libera', 'observaciones']

export async function agregarBitacora() {
  const { quien, supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_bitacora').insert({ fecha: hoy(), creado_por: quien.id })
  falla(error)
}

export async function guardarBitacora(id: string, campo: string, valor: string) {
  const { supabase } = await contexto()
  if (!CAMPOS_BITACORA.includes(campo)) throw new Error('Campo no válido.')
  if (campo === 'fecha' && valor && !esFecha(valor)) throw new Error('Fecha no válida.')
  if (campo === 'tipo' && valor && !['P', 'C'].includes(valor)) throw new Error('El tipo es P (preventivo) o C (correctivo).')
  const { error } = await supabase.from('mantenimiento_bitacora').update({ [campo]: valor || null }).eq('id', id)
  falla(error)
}

export async function eliminarBitacora(id: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_bitacora').delete().eq('id', id)
  falla(error)
}

// ---------- FMT-03 Lista de verificación de mantenimiento preventivo ----------
export async function agregarVerificacion(equipoId: string, fecha: string) {
  const { supabase } = await contexto()
  const f = esFecha(fecha) ? fecha : hoy()
  const { error } = await supabase.from('mantenimiento_verif_registros').insert({ equipo_id: equipoId, fecha: f })
  falla(error)
}

export async function eliminarVerificacion(registroId: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_verif_registros').delete().eq('id', registroId)
  falla(error)
}

export async function guardarVerifEncabezado(registroId: string, campo: 'fecha' | 'realizado_por', valor: string) {
  const { supabase } = await contexto()
  if (campo === 'fecha' && !esFecha(valor)) throw new Error('Fecha no válida.')
  const { error } = await supabase.from('mantenimiento_verif_registros').update({ [campo]: valor || null }).eq('id', registroId)
  falla(error)
}

export async function guardarVerifCelda(registroId: string, puntoId: string, valor: string) {
  const { supabase } = await contexto()
  if (!valor) {
    const { error } = await supabase.from('mantenimiento_verif_resp').delete().eq('registro_id', registroId).eq('punto_id', puntoId)
    return falla(error)
  }
  if (!['C', 'NC'].includes(valor)) throw new Error('Valor no válido.')
  const { error } = await supabase.from('mantenimiento_verif_resp').upsert({ registro_id: registroId, punto_id: puntoId, resultado: valor }, { onConflict: 'registro_id,punto_id' })
  falla(error)
}

export async function agregarHallazgo(equipoId: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_verif_hallazgos').insert({ equipo_id: equipoId, fecha: hoy() })
  falla(error)
}

export async function guardarHallazgo(id: string, campo: string, valor: string) {
  const { supabase } = await contexto()
  if (!['fecha', 'descripcion'].includes(campo)) throw new Error('Campo no válido.')
  if (campo === 'fecha' && valor && !esFecha(valor)) throw new Error('Fecha no válida.')
  const { error } = await supabase.from('mantenimiento_verif_hallazgos').update({ [campo]: valor || null }).eq('id', id)
  falla(error)
}

export async function eliminarHallazgo(id: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_verif_hallazgos').delete().eq('id', id)
  falla(error)
}

// ---------- FMT-01 Programa de mantenimiento preventivo (vista de hoja) ----------
export async function fijarEstadoMes(itemId: string, anio: number, mes: number, estado: string) {
  const { supabase } = await contexto()
  if (!['', 'P', 'R'].includes(estado) || mes < 1 || mes > 12) throw new Error('Valor no válido.')
  const programado = estado !== ''
  const realizado = estado === 'R'
  const { data: ex } = await supabase.from('mantenimiento_mensual').select('id').eq('item_id', itemId).eq('anio', anio).eq('mes', mes).maybeSingle()
  const datos = { programado, realizado, fecha_realizado: realizado ? hoy() : null }
  if (ex) {
    const { error } = await supabase.from('mantenimiento_mensual').update(datos).eq('id', ex.id)
    return falla(error)
  }
  if (!programado) return
  const { error } = await supabase.from('mantenimiento_mensual').insert({ item_id: itemId, anio, mes, ...datos })
  falla(error)
}

const CAMPOS_PROGRAMA = ['numero', 'nombre', 'criticidad', 'frecuencia', 'descripcion', 'documento_registro']

export async function guardarItemPrograma(id: string, campo: string, valor: string) {
  const { supabase } = await contexto()
  if (!CAMPOS_PROGRAMA.includes(campo)) throw new Error('Campo no válido.')
  if (campo === 'nombre' && !valor.trim()) throw new Error('El nombre no puede quedar vacío.')
  const v = campo === 'numero' ? (valor ? Number(valor) : null) : campo === 'nombre' || campo === 'criticidad' ? valor : valor || null
  const { error } = await supabase.from('mantenimiento_catalogo').update({ [campo]: v }).eq('id', id)
  falla(error)
}

export async function agregarItemPrograma(nave: string) {
  const { supabase } = await contexto()
  const { count } = await supabase.from('mantenimiento_catalogo').select('id', { count: 'exact', head: true }).eq('nave', nave).eq('tipo', 'mantenimiento')
  const { error } = await supabase.from('mantenimiento_catalogo').insert({ nave, tipo: 'mantenimiento', nombre: 'Nuevo equipo', criticidad: 'NA', orden: (count ?? 0) + 1 })
  falla(error)
}

export async function eliminarItemPrograma(id: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('mantenimiento_catalogo').delete().eq('id', id)
  falla(error)
}
