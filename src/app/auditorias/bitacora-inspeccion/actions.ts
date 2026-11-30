'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const RUTA = '/auditorias/bitacora-inspeccion'

function txt(fd: FormData, campo: string) {
  const v = String(fd.get(campo) ?? '').trim()
  return v === '' ? null : v
}

function falla(hoja: string, msg: string): never {
  redirect(RUTA + '?hoja=' + hoja + '&error=' + encodeURIComponent(msg))
}

function num(fd: FormData, campo: string) {
  const s = String(fd.get(campo) ?? '').trim().replace(',', '.')
  if (s === '') return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

function valor(fd: FormData, campo: string, validos: string[]) {
  const v = String(fd.get(campo) ?? '')
  return validos.includes(v) ? v : null
}

// FSG-65 Sección A · Recibo (criterios FSG-64)
export async function guardarRecibo(fd: FormData) {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const campos = ['c_sello', 'c_caja_plagas', 'c_caja_olores', 'c_caja_claros', 'c_caja_extrana', 'c_cantidad', 'c_tarima_emplayada', 'c_tarima_plagas', 'c_tarima_pid', 'c_granel_humedad', 'c_granel_plagas', 'c_empaque', 'c_tarima_estado', 'c_sin_derrames', 'c_producto_coincide']
  const c: Record<string, string> = {}
  for (const k of campos) {
    const v = valor(fd, k, ['C', 'NC', 'NA'])
    if (!v) falla('recibo', 'Falta contestar todos los criterios (C, NC o NA).')
    c[k] = v
  }
  const nave = valor(fd, 'nave', ['N1', 'N2'])
  const fecha = txt(fd, 'fecha')
  const cliente = txt(fd, 'cliente')
  const producto = txt(fd, 'producto')
  if (!nave || !fecha || !cliente || !producto) falla('recibo', 'Captura fecha, nave, cliente y producto.')

  const cantDoc = num(fd, 'cant_documento')
  const cantCont = num(fd, 'cant_contada')
  const hayDif = cantDoc !== null && cantCont !== null && cantDoc !== cantCont
  const hayNC = Object.values(c).includes('NC') || hayDif
  const desviacion = txt(fd, 'desviacion')
  const accion = txt(fd, 'accion_inmediata')
  const decision = valor(fd, 'decision', ['ACEPTADO', 'ACEPTADO POR CLIENTE CON DESVIACIÓN', 'RECHAZADO'])
  if (hayNC && (!desviacion || !accion || !decision)) {
    falla('recibo', 'Hay un NC o una diferencia contra la factura: describe la desviación, la acción inmediata y la decisión final. Avisa al Supervisor de almacén para que informe al cliente.')
  }

  const { error } = await supabase.from('fsg65_recibos').insert({
    fecha,
    hora_inicio: txt(fd, 'hora_inicio'),
    hora_fin: txt(fd, 'hora_fin'),
    nave,
    cliente,
    producto,
    lotes: txt(fd, 'lotes'),
    cantidad: txt(fd, 'cantidad'),
    documento: txt(fd, 'documento'),
    linea_transporte: txt(fd, 'linea_transporte'),
    placas: txt(fd, 'placas'),
    sello: txt(fd, 'sello'),
    folio_fsp03: txt(fd, 'folio_fsp03'),
    proyecto: txt(fd, 'proyecto'),
    tarimas_danadas: num(fd, 'tarimas_danadas'),
    cant_documento: cantDoc,
    cant_contada: cantCont,
    ...c,
    decision,
    desviacion,
    accion_inmediata: accion,
    aviso_cliente: txt(fd, 'aviso_cliente'),
    folio_psg02: txt(fd, 'folio_psg02'),
    inspecciono_id: quien.id,
    inspecciono_nombre: quien.nombre,
  })
  if (error) falla('recibo', error.message)
  revalidatePath(RUTA)
  redirect(RUTA + '?hoja=recibo&ok=' + encodeURIComponent(hayNC ? 'Recibo guardado con desviación.' : 'Recibo guardado.'))
}

// FSG-65 Sección B · Carga PCC 2 (tolerancia cero, sin NA)
export async function guardarCarga(fd: FormData) {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const campos = ['c_fisico_tarimas', 'c_fisico_unas', 'c_quimico', 'c_biologico']
  const c: Record<string, string> = {}
  for (const k of campos) {
    const v = valor(fd, k, ['C', 'NC'])
    if (!v) falla('carga', 'En el PCC 2 todos los límites críticos se contestan C o NC (no se permite NA).')
    c[k] = v
  }
  const pcc2NC = Object.values(c).includes('NC')
  for (const k of ['c_empaque', 'c_tarima_estado', 'c_sin_derrames', 'c_producto_coincide', 'c_estiba', 'c_distribucion', 'c_amarre', 'c_sin_sobrepeso']) {
    const x = valor(fd, k, ['C', 'NC', 'NA'])
    if (!x) falla('carga', 'Falta contestar la condición física, la carga y la cantidad (C, NC o NA).')
    c[k] = x
  }
  const nave = valor(fd, 'nave', ['N1', 'N2'])
  const fecha = txt(fd, 'fecha')
  const cliente = txt(fd, 'cliente')
  const producto = txt(fd, 'producto')
  if (!nave || !fecha || !cliente || !producto) falla('carga', 'Captura fecha, nave, cliente y producto.')

  const cantDoc = num(fd, 'cant_documento')
  const cantCont = num(fd, 'cant_contada')
  const hayDif = cantDoc !== null && cantCont !== null && cantDoc !== cantCont
  const hayNC = Object.values(c).includes('NC') || hayDif
  const desviacion = txt(fd, 'desviacion')
  const correccion = txt(fd, 'correccion')
  if (hayNC && (!desviacion || !correccion)) {
    falla('carga', 'Hay un NC o una diferencia contra la orden de salida: describe la desviación y la corrección o acción inmediata. Si el NC es del PCC 2, la carga se detiene.')
  }

  const { error } = await supabase.from('fsg65_cargas').insert({
    fecha,
    hora_inicio: txt(fd, 'hora_inicio'),
    hora_fin: txt(fd, 'hora_fin'),
    nave,
    cliente,
    producto,
    lotes: txt(fd, 'lotes'),
    tarimas: txt(fd, 'tarimas'),
    embarque: txt(fd, 'embarque'),
    linea_transporte: txt(fd, 'linea_transporte'),
    placas: txt(fd, 'placas'),
    sello: txt(fd, 'sello'),
    folio_fsp03: txt(fd, 'folio_fsp03'),
    montacargas: txt(fd, 'montacargas'),
    proyecto: txt(fd, 'proyecto'),
    tarimas_danadas: num(fd, 'tarimas_danadas'),
    cant_documento: cantDoc,
    cant_contada: cantCont,
    ...c,
    desviacion,
    correccion,
    cantidad_afectada: txt(fd, 'cantidad_afectada'),
    folio_psg02: txt(fd, 'folio_psg02'),
    aviso_plagas: valor(fd, 'aviso_plagas', ['SÍ', 'NO', 'NA']),
    libero_nombre: txt(fd, 'libero_nombre'),
    monitoreo_id: quien.id,
    monitoreo_nombre: quien.nombre,
  })
  if (error) falla('carga', error.message)
  revalidatePath(RUTA)
  redirect(
    RUTA + '?hoja=carga&ok=' + encodeURIComponent(pcc2NC ? 'Carga DETENIDA registrada. Se avisó al Coordinador del SGI.' : hayNC ? 'Carga registrada con desviación.' : 'Carga liberada y registrada.')
  )
}

// Verificación semanal del Coordinador del SGI: cuenta los registros y los marca como verificados
export async function guardarVerificacion(fd: FormData) {
  const quien = await requerirUsuario()
  if (quien.rol !== 'coordinador_sgi') throw new Error('La verificación la hace el Coordinador del SGI.')
  const supabase = await createClient()
  const desde = txt(fd, 'semana_del')
  const hasta = txt(fd, 'al')
  const nave = valor(fd, 'nave', ['N1', 'N2'])
  const completos = valor(fd, 'registros_completos', ['SÍ', 'NO'])
  const cerradas = valor(fd, 'acciones_cerradas', ['SÍ', 'NO', 'NA'])
  if (!desde || !hasta || !nave || !completos || !cerradas) falla('verificacion', 'Captura el periodo, la nave y las dos revisiones.')

  const { count: nRec } = await supabase.from('fsg65_recibos').select('id', { count: 'exact', head: true }).eq('nave', nave).gte('fecha', desde).lte('fecha', hasta)
  const { data: cargas } = await supabase.from('fsg65_cargas').select('id, resultado').eq('nave', nave).gte('fecha', desde).lte('fecha', hasta)
  const detenidas = (cargas ?? []).filter((x) => x.resultado === 'DETENIDO').length

  const { error } = await supabase.from('fsg65_verificaciones').insert({
    semana_del: desde,
    al: hasta,
    nave,
    recibos: nRec ?? 0,
    cargas: (cargas ?? []).length,
    detenidas,
    registros_completos: completos,
    acciones_cerradas: cerradas,
    observaciones: txt(fd, 'observaciones'),
    verifico_id: quien.id,
    verifico_nombre: quien.nombre,
  })
  if (error) falla('verificacion', error.message)

  const marca = { verificado_por: quien.id, verificado_nombre: quien.nombre, verificado_en: new Date().toISOString() }
  await supabase.from('fsg65_recibos').update(marca).eq('nave', nave).gte('fecha', desde).lte('fecha', hasta).is('verificado_en', null)
  await supabase.from('fsg65_cargas').update(marca).eq('nave', nave).gte('fecha', desde).lte('fecha', hasta).is('verificado_en', null)

  revalidatePath(RUTA)
  redirect(RUTA + '?hoja=verificacion&ok=' + encodeURIComponent('Verificación guardada y registros del periodo marcados como verificados.'))
}
