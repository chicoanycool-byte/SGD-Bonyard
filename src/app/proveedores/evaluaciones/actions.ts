'use server'

import { revalidatePath } from 'next/cache'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { criteriosDe } from '@/lib/criteriosProveedores'

async function contexto() {
  const quien = await requerirUsuario()
  if (quien.rol !== 'coordinador_sgi') throw new Error('No autorizado.')
  return { quien, supabase: await createClient() }
}

const esFecha = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v)
const falla = (e: { message: string } | null) => {
  if (e) throw new Error('No se pudo guardar: ' + e.message)
}

type Fila = {
  proveedor_id: string
  es_na: boolean
  criterio_1: number | null
  criterio_2: number | null
  criterio_3: number | null
  criterio_4: number | null
  criterio_5: number | null
  criterio_6: number | null
}

// Calcula puntaje, % y clasificación igual que el FCO-05: ≥ 81 % es TIPO A.
async function recalcular(id: string) {
  const { supabase } = await contexto()
  const { data } = await supabase.from('evaluaciones_proveedor').select('proveedor_id, es_na, criterio_1, criterio_2, criterio_3, criterio_4, criterio_5, criterio_6').eq('id', id).single()
  if (!data) return
  const f = data as unknown as Fila
  const { data: prov } = await supabase.from('proveedores').select('categoria').eq('id', f.proveedor_id).single()
  const criterios = criteriosDe(prov?.categoria ?? 'transporte')
  const v = [f.criterio_1, f.criterio_2, f.criterio_3, f.criterio_4, f.criterio_5, f.criterio_6]
  let puntaje: number | null = null
  let pct: number | null = null
  let clase: 'tipo_a' | 'tipo_b' | null = null
  if (!f.es_na && v.every((x) => x !== null)) {
    puntaje = Math.round(criterios.reduce((a, c, i) => a + (v[i] as number) * c.peso, 0) * 1000) / 1000
    pct = Math.round((puntaje / 10) * 10000) / 10000
    clase = pct >= 0.81 ? 'tipo_a' : 'tipo_b'
  }
  const { error } = await supabase.from('evaluaciones_proveedor').update({ puntaje_ponderado: puntaje, calificacion_pct: pct, clasificacion: clase, requiere_reevaluacion: clase === 'tipo_b' }).eq('id', id)
  falla(error)
}

export async function agregarEvaluacionFila(categoria: string) {
  const { quien, supabase } = await contexto()
  const { data: prov } = await supabase.from('proveedores').select('id').eq('estatus', 'activo').eq('categoria', categoria).order('nombre').limit(1)
  if (!prov?.[0]) throw new Error('Esta categoría no tiene proveedores. Da de alta uno primero.')
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
  const { error } = await supabase.from('evaluaciones_proveedor').insert({ proveedor_id: prov[0].id, fecha_evaluacion: hoy, evaluado_por: quien.id })
  falla(error)
  revalidatePath('/proveedores/evaluaciones')
}

export async function guardarEvaluacionCelda(id: string, campo: string, valor: string) {
  const { supabase } = await contexto()
  const v = valor.trim()
  let cambio: Record<string, unknown>
  if (campo === 'fecha') {
    if (!esFecha(v)) throw new Error('Fecha no válida.')
    cambio = { fecha_evaluacion: v }
  } else if (/^c[1-6]$/.test(campo)) {
    const n = v === '' ? null : Number(v.replace(',', '.'))
    if (n !== null && (Number.isNaN(n) || n < 0 || n > 10)) throw new Error('La calificación va de 0 a 10.')
    cambio = { ['criterio_' + campo[1]]: n }
  } else if (campo === 'na') {
    cambio = v.toUpperCase() === 'N/A' ? { es_na: true, criterio_1: null, criterio_2: null, criterio_3: null, criterio_4: null, criterio_5: null, criterio_6: null } : { es_na: false }
  } else if (campo === 'observaciones') {
    cambio = { observaciones: v || null }
  } else if (campo === 'proveedor') {
    const { data } = await supabase.from('proveedores').select('id').eq('nombre', v).eq('estatus', 'activo').limit(1)
    if (!data?.[0]) throw new Error('Ese proveedor no existe. Usa el nombre tal como está dado de alta.')
    cambio = { proveedor_id: data[0].id }
  } else {
    throw new Error('Campo no válido.')
  }
  const { error } = await supabase.from('evaluaciones_proveedor').update(cambio).eq('id', id)
  falla(error)
  await recalcular(id)
  revalidatePath('/proveedores/evaluaciones')
}

export async function eliminarEvaluacionFila(id: string) {
  const { supabase } = await contexto()
  const { error } = await supabase.from('evaluaciones_proveedor').delete().eq('id', id)
  falla(error)
  revalidatePath('/proveedores/evaluaciones')
}
