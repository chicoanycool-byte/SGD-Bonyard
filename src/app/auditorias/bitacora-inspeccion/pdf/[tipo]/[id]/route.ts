import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { crearPdf, type Linea } from '@/lib/pdfSimple'

type Fila = Record<string, string | number | null>
type Par = [string, string]

const COMUNES: Par[] = [
  ['fecha', 'Fecha'],
  ['hora_inicio', 'Hora de registro'],
  ['nave', 'Nave'],
  ['cliente', 'Cliente'],
  ['proyecto', 'Proyecto'],
  ['producto', 'Producto'],
  ['lotes', 'Lote(s)'],
]
const RECIBO_DATOS: Par[] = [
  ['cantidad', 'Cant. tarimas / bultos'],
  ['documento', 'No. entrada / factura / packing list'],
  ['linea_transporte', 'Linea de transporte'],
  ['placas', 'Placas caja'],
  ['sello', 'No. sello'],
]
const CARGA_DATOS: Par[] = [
  ['tarimas', 'No. tarimas'],
  ['embarque', 'No. embarque / remision'],
  ['linea_transporte', 'Linea de transporte'],
  ['placas', 'Placas caja'],
  ['sello', 'No. sello'],
]
const FISICO: Par[] = [
  ['c_empaque', 'Empaque integro'],
  ['c_tarima_estado', 'Tarimas en buen estado'],
  ['c_sin_derrames', 'Sin derrames ni fugas'],
  ['c_producto_coincide', 'Producto, lote y caducidad coinciden con el documento'],
]
const RECIBO_CRIT: Par[] = [
  ['c_sello', 'Sello integro y coincide con documentos'],
  ['c_caja_plagas', 'Caja sin plagas'],
  ['c_caja_olores', 'Caja sin olores'],
  ['c_caja_claros', 'Caja sin claros de luz'],
  ['c_caja_extrana', 'Caja sin materia extrana'],
  ['c_cantidad', 'Cantidad coincide con etiqueta / packing list'],
  ['c_tarima_emplayada', 'Tarima emplayada, alineada, sin empaque danado'],
  ['c_tarima_plagas', 'Tarima sin plagas'],
  ['c_tarima_pid', 'Tarima con etiqueta PID'],
  ['c_granel_humedad', 'Granel: sin humedad ni dano fisico'],
  ['c_granel_plagas', 'Granel: sin plagas'],
]
const CARGA_CRIT: Par[] = [
  ['c_fisico_tarimas', 'FISICO - Tarimas sin desprendimientos'],
  ['c_fisico_unas', 'FISICO - Unas del montacargas sin materia extrana'],
  ['c_quimico', 'QUIMICO - Montacargas sin fugas'],
  ['c_biologico', 'BIOLOGICO - Producto y tarimas sin plagas'],
]
const CARGA_OK: Par[] = [
  ['c_estiba', 'Estiba correcta'],
  ['c_distribucion', 'Distribucion del peso uniforme'],
  ['c_amarre', 'Producto amarrado / asegurado'],
  ['c_sin_sobrepeso', 'Sin exceso de peso'],
]
const CANTIDAD: Par[] = [
  ['tarimas_danadas', 'Tarimas / bultos danados'],
  ['cant_documento', 'Cantidad segun documento'],
  ['cant_contada', 'Cantidad contada'],
  ['diferencia', 'Diferencia'],
]

function val(f: Fila, k: string) {
  const x = f[k]
  return x === null || x === undefined || x === '' ? '-' : String(x)
}

export async function GET(_req: Request, { params }: { params: Promise<{ tipo: string; id: string }> }) {
  await requerirUsuario()
  const { tipo, id } = await params
  if (tipo !== 'recibo' && tipo !== 'carga') return new Response('No encontrado', { status: 404 })
  const supabase = await createClient()
  const { data } = await supabase.from(tipo === 'recibo' ? 'fsg65_recibos' : 'fsg65_cargas').select('*').eq('id', id).maybeSingle()
  if (!data) return new Response('No encontrado', { status: 404 })
  const f = data as Fila
  const esRecibo = tipo === 'recibo'

  const lineas: Linea[] = []
  const seccion = (titulo: string, filas: Par[]) => {
    lineas.push({ t: titulo, b: true, s: 11, gap: 8 })
    for (const [k, l] of filas) lineas.push({ t: l + ': ' + val(f, k), x: 8 })
  }
  lineas.push({ t: 'FSG-65 Bitacora de inspeccion en recibo y embarque', b: true, s: 15 })
  lineas.push({ t: esRecibo ? 'A. Recibo (PBAL-01)' : 'B. Carga PCC 2 (PBAL-05)', s: 11 })
  lineas.push({ t: 'Resultado: ' + val(f, 'resultado'), b: true, s: 12, gap: 4 })
  seccion('Datos generales', [...COMUNES, ...(esRecibo ? RECIBO_DATOS : CARGA_DATOS)])
  seccion(esRecibo ? 'Inocuidad (C = cumple, NC = no cumple, NA = no aplica)' : 'PCC 2 (C = cumple, NC = no cumple)', esRecibo ? RECIBO_CRIT : CARGA_CRIT)
  seccion('Condicion fisica del producto', FISICO)
  seccion('Cantidad contra documento', CANTIDAD)
  if (!esRecibo) seccion('Carga correcta', CARGA_OK)
  seccion(
    'Desviacion y acciones',
    esRecibo
      ? [['desviacion', 'Desviacion'], ['accion_inmediata', 'Accion inmediata'], ['decision', 'Decision final'], ['aviso_cliente', 'Aviso al cliente'], ['folio_psg02', 'Folio PSG-02']]
      : [['desviacion', 'Desviacion'], ['correccion', 'Correccion / accion inmediata'], ['cantidad_afectada', 'Cant. producto afectado'], ['folio_psg02', 'Folio PSG-02'], ['aviso_plagas', 'Aviso a control de plagas MSG-09'], ['libero_nombre', 'Libero la carga']],
  )
  lineas.push({ t: 'Responsables', b: true, s: 11, gap: 8 })
  lineas.push({ t: (esRecibo ? 'Inspecciono' : 'Monitoreo') + ' (usuario que lo lleno): ' + val(f, esRecibo ? 'inspecciono_nombre' : 'monitoreo_nombre'), x: 8 })
  lineas.push({ t: 'Verifico SGI: ' + (f.verificado_en ? val(f, 'verificado_nombre') + ' - ' + String(f.verificado_en).slice(0, 10) : 'Pendiente'), x: 8 })

  const bytes = crearPdf(lineas)
  const nombre = 'FSG-65-' + tipo + '-' + val(f, 'fecha') + '.pdf'
  return new Response(new Uint8Array(bytes), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'attachment; filename="' + nombre + '"',
      'Cache-Control': 'no-store',
    },
  })
}
