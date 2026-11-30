'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const RUTA = '/catalogos/clientes'

async function coordinador() {
  const quien = await requerirUsuario()
  if (quien.rol !== 'coordinador_sgi') throw new Error('Solo el Coordinador del SGI puede modificar el catálogo.')
  return quien
}

function listo(msg: string): never {
  revalidatePath(RUTA)
  redirect(RUTA + '?ok=' + encodeURIComponent(msg))
}
function falla(msg: string): never {
  redirect(RUTA + '?error=' + encodeURIComponent(msg))
}

function limpiar(s: string) {
  return s.replace(/\s+/g, ' ').trim()
}

export async function agregarCliente(fd: FormData) {
  await coordinador()
  const nombre = limpiar(String(fd.get('nombre') ?? ''))
  if (!nombre) falla('Captura el nombre del cliente.')
  const supabase = await createClient()
  const { error } = await supabase.from('sgd_clientes').insert({ nombre })
  if (error) falla(error.code === '23505' ? 'Ese cliente ya existe.' : error.message)
  listo('Cliente agregado.')
}

export async function agregarProyecto(fd: FormData) {
  await coordinador()
  const clienteId = String(fd.get('cliente_id') ?? '')
  const nombre = limpiar(String(fd.get('nombre') ?? ''))
  if (!clienteId || !nombre) falla('Captura el nombre del proyecto.')
  const supabase = await createClient()
  const { error } = await supabase.from('sgd_proyectos').insert({ cliente_id: clienteId, nombre })
  if (error) falla(error.code === '23505' ? 'Ese proyecto ya existe en el cliente.' : error.message)
  listo('Proyecto agregado.')
}

export async function eliminarCliente(fd: FormData) {
  await coordinador()
  const id = String(fd.get('id') ?? '')
  const supabase = await createClient()
  const { error } = await supabase.from('sgd_clientes').delete().eq('id', id)
  if (error) falla(error.message)
  listo('Cliente quitado junto con sus proyectos.')
}

export async function eliminarProyecto(fd: FormData) {
  await coordinador()
  const id = String(fd.get('id') ?? '')
  const supabase = await createClient()
  const { error } = await supabase.from('sgd_proyectos').delete().eq('id', id)
  if (error) falla(error.message)
  listo('Proyecto quitado.')
}

// Carga masiva: pegar desde Excel (columnas Cliente y Proyecto) o subir un archivo CSV / TXT
export async function importarCatalogo(fd: FormData) {
  await coordinador()
  let texto = String(fd.get('texto') ?? '')
  const archivo = fd.get('archivo')
  if (archivo instanceof File && archivo.size > 0) texto = await archivo.text()
  texto = texto.replace(/^\uFEFF/, '')
  const lineas = texto.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lineas.length === 0) falla('No hay nada que cargar. Pega las columnas Cliente y Proyecto o sube un archivo CSV.')

  const filas: { cliente: string; proyecto: string | null }[] = []
  for (const l of lineas) {
    const sep = l.includes('\t') ? '\t' : l.includes(';') ? ';' : ','
    const partes = l.split(sep).map((p) => limpiar(p.replace(/^"|"$/g, '')))
    if (!partes[0]) continue
    if (filas.length === 0 && partes[0].toLowerCase() === 'cliente') continue
    filas.push({ cliente: partes[0], proyecto: partes[1] ? partes[1] : null })
  }
  if (filas.length === 0) falla('No encontré filas válidas.')

  const supabase = await createClient()
  const { data: existentes } = await supabase.from('sgd_clientes').select('id, nombre')
  const mapa = new Map<string, string>((existentes ?? []).map((c) => [c.nombre.toLowerCase().trim(), c.id as string]))
  let nuevosClientes = 0
  let nuevosProyectos = 0

  for (const nombre of Array.from(new Set(filas.map((f) => f.cliente)))) {
    const k = nombre.toLowerCase().trim()
    if (mapa.has(k)) continue
    const { data, error } = await supabase.from('sgd_clientes').insert({ nombre }).select('id').single()
    if (error || !data) falla('No se pudo crear el cliente ' + nombre + ': ' + (error?.message ?? ''))
    mapa.set(k, data.id as string)
    nuevosClientes++
  }

  const { data: proyExist } = await supabase.from('sgd_proyectos').select('cliente_id, nombre')
  const vistos = new Set((proyExist ?? []).map((p) => p.cliente_id + '|' + p.nombre.toLowerCase().trim()))
  const porInsertar: { cliente_id: string; nombre: string }[] = []
  for (const f of filas) {
    if (!f.proyecto) continue
    const cid = mapa.get(f.cliente.toLowerCase().trim())
    if (!cid) continue
    const k = cid + '|' + f.proyecto.toLowerCase().trim()
    if (vistos.has(k)) continue
    vistos.add(k)
    porInsertar.push({ cliente_id: cid, nombre: f.proyecto })
  }
  if (porInsertar.length > 0) {
    const { error } = await supabase.from('sgd_proyectos').insert(porInsertar)
    if (error) falla(error.message)
    nuevosProyectos = porInsertar.length
  }
  listo('Carga lista: ' + nuevosClientes + ' cliente(s) y ' + nuevosProyectos + ' proyecto(s) nuevos. Lo que ya existía no se duplicó.')
}
