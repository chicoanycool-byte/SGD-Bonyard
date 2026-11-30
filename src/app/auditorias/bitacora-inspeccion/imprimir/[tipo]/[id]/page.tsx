import { notFound } from 'next/navigation'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import ImprimirBoton from '../../../ImprimirBoton'

type Fila = Record<string, string | number | null>

const COMUNES: [string, string][] = [
  ['fecha', 'Fecha'],
  ['hora_inicio', 'Hora de registro'],
  ['nave', 'Nave'],
  ['cliente', 'Cliente'],
  ['proyecto', 'Proyecto'],
  ['producto', 'Producto'],
  ['lotes', 'Lote(s)'],
]
const RECIBO_DATOS: [string, string][] = [
  ['cantidad', 'Cant. tarimas / bultos'],
  ['documento', 'No. entrada / factura / packing list'],
  ['linea_transporte', 'Línea de transporte'],
  ['placas', 'Placas caja'],
  ['sello', 'No. sello'],
]
const CARGA_DATOS: [string, string][] = [
  ['tarimas', 'No. tarimas'],
  ['embarque', 'No. embarque / remisión'],
  ['linea_transporte', 'Línea de transporte'],
  ['placas', 'Placas caja'],
  ['sello', 'No. sello'],
]
const FISICO: [string, string][] = [
  ['c_empaque', 'Empaque íntegro'],
  ['c_tarima_estado', 'Tarimas en buen estado'],
  ['c_sin_derrames', 'Sin derrames ni fugas'],
  ['c_producto_coincide', 'Producto, lote y caducidad coinciden con el documento'],
]
const RECIBO_CRIT: [string, string][] = [
  ['c_sello', 'Sello íntegro y coincide con documentos'],
  ['c_caja_plagas', 'Caja sin plagas'],
  ['c_caja_olores', 'Caja sin olores'],
  ['c_caja_claros', 'Caja sin claros de luz'],
  ['c_caja_extrana', 'Caja sin materia extraña'],
  ['c_cantidad', 'Cantidad coincide con etiqueta / packing list'],
  ['c_tarima_emplayada', 'Tarima emplayada, alineada, sin empaque dañado'],
  ['c_tarima_plagas', 'Tarima sin plagas'],
  ['c_tarima_pid', 'Tarima con etiqueta PID'],
  ['c_granel_humedad', 'Granel: sin humedad ni daño físico'],
  ['c_granel_plagas', 'Granel: sin plagas'],
]
const CARGA_CRIT: [string, string][] = [
  ['c_fisico_tarimas', 'FÍSICO · Tarimas sin desprendimientos'],
  ['c_fisico_unas', 'FÍSICO · Uñas del montacargas sin materia extraña'],
  ['c_quimico', 'QUÍMICO · Montacargas sin fugas'],
  ['c_biologico', 'BIOLÓGICO · Producto y tarimas sin plagas'],
]
const CARGA_OK: [string, string][] = [
  ['c_estiba', 'Estiba correcta'],
  ['c_distribucion', 'Distribución del peso uniforme'],
  ['c_amarre', 'Producto amarrado / asegurado'],
  ['c_sin_sobrepeso', 'Sin exceso de peso'],
]

function Tabla({ titulo, filas, f }: { titulo: string; filas: [string, string][]; f: Fila }) {
  return (
    <section className="mt-4">
      <h2 className="mb-1 text-[13px] font-semibold text-by-gray-dark">{titulo}</h2>
      <table className="w-full border border-black/20 text-[12px]">
        <tbody>
          {filas.map(([k, l]) => (
            <tr key={k} className="border-t border-black/10">
              <td className="w-1/2 bg-black/[0.03] px-2 py-1">{l}</td>
              <td className="px-2 py-1">{f[k] === null || f[k] === undefined || f[k] === '' ? '—' : String(f[k])}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

export default async function ImprimirPage({ params }: { params: Promise<{ tipo: string; id: string }> }) {
  await requerirUsuario()
  const { tipo, id } = await params
  if (tipo !== 'recibo' && tipo !== 'carga') notFound()
  const supabase = await createClient()
  const { data } = await supabase.from(tipo === 'recibo' ? 'fsg65_recibos' : 'fsg65_cargas').select('*').eq('id', id).maybeSingle()
  if (!data) notFound()
  const f = data as Fila
  const esRecibo = tipo === 'recibo'
  const capturo = esRecibo ? f.inspecciono_nombre : f.monitoreo_nombre
  const extra: [string, string][] = [
    ['tarimas_danadas', 'Tarimas / bultos dañados'],
    ['cant_documento', 'Cantidad según documento'],
    ['cant_contada', 'Cantidad contada'],
    ['diferencia', 'Diferencia'],
  ]
  const final: [string, string][] = esRecibo
    ? [['desviacion', 'Desviación'], ['accion_inmediata', 'Acción inmediata'], ['decision', 'Decisión final'], ['aviso_cliente', 'Aviso al cliente'], ['folio_psg02', 'Folio PSG-02']]
    : [['desviacion', 'Desviación'], ['correccion', 'Corrección / acción inmediata'], ['cantidad_afectada', 'Cant. producto afectado'], ['folio_psg02', 'Folio PSG-02'], ['aviso_plagas', 'Aviso a control de plagas MSG-09'], ['libero_nombre', 'Liberó la carga']]

  return (
    <div className="mx-auto max-w-3xl bg-white p-6 text-by-gray-dark">
      <div className="mb-3 flex items-center justify-between print:hidden">
        <a href="/auditorias/bitacora-inspeccion" className="text-[12px] text-by-accent">
          ← Regresar
        </a>
        <ImprimirBoton />
      </div>
      <h1 className="text-[16px] font-semibold">FSG-65 Bitácora de inspección en recibo y embarque</h1>
      <p className="text-[12px] text-by-gray-light">{esRecibo ? 'A. Recibo (PBAL-01)' : 'B. Carga PCC 2 (PBAL-05)'}</p>
      <p className="mt-1 text-[12px]">
        Resultado: <b>{String(f.resultado)}</b>
      </p>
      <Tabla titulo="Datos generales" filas={[...COMUNES, ...(esRecibo ? RECIBO_DATOS : CARGA_DATOS)]} f={f} />
      <Tabla titulo={esRecibo ? 'Inocuidad (C = cumple, NC = no cumple, NA = no aplica)' : 'PCC 2 (C = cumple, NC = no cumple)'} filas={esRecibo ? RECIBO_CRIT : CARGA_CRIT} f={f} />
      <Tabla titulo="Condición física del producto" filas={FISICO} f={f} />
      <Tabla titulo="Cantidad contra documento" filas={extra} f={f} />
      {!esRecibo && <Tabla titulo="Carga correcta" filas={CARGA_OK} f={f} />}
      <Tabla titulo="Desviación y acciones" filas={final} f={f} />
      <Tabla
        titulo="Responsables"
        filas={[['capturo', esRecibo ? 'Inspeccionó (usuario que lo llenó)' : 'Monitoreó (usuario que lo llenó)'], ['verif', 'Verificó SGI']]}
        f={{ capturo: capturo ?? null, verif: f.verificado_en ? String(f.verificado_nombre) + ' · ' + String(f.verificado_en).slice(0, 10) : 'Pendiente' }}
      />
    </div>
  )
}
