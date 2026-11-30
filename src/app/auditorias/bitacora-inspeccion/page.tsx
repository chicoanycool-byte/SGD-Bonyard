import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { guardarRecibo, guardarCarga, guardarVerificacion } from './actions'
import ClienteProyecto from './ClienteProyecto'

const RUTA = '/auditorias/bitacora-inspeccion'
const INPUT = 'rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark'

type Recibo = {
  id: string
  fecha: string
  nave: string
  cliente: string
  producto: string
  lotes: string | null
  resultado: string
  decision: string | null
  hora_inicio: string | null
  proyecto: string | null
  cant_documento: number | null
  cant_contada: number | null
  diferencia: number | null
  desviacion: string | null
  accion_inmediata: string | null
  folio_psg02: string | null
  inspecciono_nombre: string | null
  verificado_nombre: string | null
  verificado_en: string | null
}
type Carga = {
  id: string
  fecha: string
  nave: string
  cliente: string
  producto: string
  lotes: string | null
  embarque: string | null
  montacargas: string | null
  hora_inicio: string | null
  proyecto: string | null
  cant_documento: number | null
  cant_contada: number | null
  diferencia: number | null
  resultado: string
  desviacion: string | null
  correccion: string | null
  folio_psg02: string | null
  libero_nombre: string | null
  monitoreo_nombre: string | null
  verificado_nombre: string | null
  verificado_en: string | null
}
type Verif = {
  id: string
  semana_del: string
  al: string
  nave: string
  recibos: number
  cargas: number
  detenidas: number
  registros_completos: string
  acciones_cerradas: string
  observaciones: string | null
  verifico_nombre: string | null
}

function Campo({ label, name, tipo = 'text', requerido = false, defecto }: { label: string; name: string; tipo?: string; requerido?: boolean; defecto?: string }) {
  return (
    <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
      {label}
      <input type={tipo} name={name} required={requerido} defaultValue={defecto} className={INPUT} />
    </label>
  )
}

function Criterio({ label, name, na = true }: { label: string; name: string; na?: boolean }) {
  return (
    <label className="flex items-center justify-between gap-2 rounded-lg border border-black/10 bg-white px-3 py-2 text-[12px] text-by-gray-dark">
      <span>{label}</span>
      <select name={name} required defaultValue="" className="rounded-md border border-black/10 px-1.5 py-1 text-[12px]">
        <option value="" disabled>
          —
        </option>
        <option value="C">C</option>
        <option value="NC">NC</option>
        {na && <option value="NA">NA</option>}
      </select>
    </label>
  )
}

function Naves() {
  return (
    <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
      Nave
      <select name="nave" required defaultValue="" className={INPUT}>
        <option value="" disabled>
          —
        </option>
        <option value="N1">Nave 1</option>
        <option value="N2">Nave 2</option>
      </select>
    </label>
  )
}

function Resultado({ r }: { r: string }) {
  const malo = r === 'CON DESVIACIÓN' || r === 'DETENIDO'
  return <span className={'rounded-full px-2 py-0.5 text-[11px] ' + (malo ? 'bg-red-50 text-red-600' : 'bg-[#e6f0ea] text-[#2f7a54]')}>{r}</span>
}

function Bloques({ carga }: { carga: boolean }) {
  const doc = carga ? 'orden de salida / remisión' : 'factura / packing list'
  return (
    <>
      <div className="rounded-lg border border-black/10 bg-white p-3">
        <p className="mb-2 text-[12px] font-semibold text-by-gray-dark">Condición física del producto</p>
        <div className="grid gap-2 md:grid-cols-2">
          <Criterio label="Empaque íntegro (sin roturas, golpes ni humedad)" name="c_empaque" />
          <Criterio label="Tarimas en buen estado (sin quebraduras)" name="c_tarima_estado" />
          <Criterio label="Sin derrames ni fugas de producto" name="c_sin_derrames" />
          <Criterio label="Producto, lote y caducidad coinciden con el documento" name="c_producto_coincide" />
          <Campo label="Tarimas / bultos dañados (cantidad)" name="tarimas_danadas" tipo="number" />
        </div>
      </div>
      <div className="rounded-lg border border-black/10 bg-white p-3">
        <p className="mb-2 text-[12px] font-semibold text-by-gray-dark">Cantidad contra {doc}</p>
        <div className="grid gap-2 md:grid-cols-3">
          <Campo label={'Cantidad según ' + doc} name="cant_documento" tipo="number" />
          <Campo label="Cantidad contada" name="cant_contada" tipo="number" />
          <p className="self-end text-[11.5px] text-by-gray-light">Si no coinciden se marca desviación y hay que describirla.</p>
        </div>
      </div>
      {carga && (
        <div className="rounded-lg border border-black/10 bg-white p-3">
          <p className="mb-2 text-[12px] font-semibold text-by-gray-dark">Carga correcta</p>
          <div className="grid gap-2 md:grid-cols-2">
            <Criterio label="Estiba correcta (altura y cantidad de tarimas)" name="c_estiba" />
            <Criterio label="Distribución del peso uniforme en la caja" name="c_distribucion" />
            <Criterio label="Producto amarrado / asegurado" name="c_amarre" />
            <Criterio label="Sin exceso de peso" name="c_sin_sobrepeso" />
          </div>
        </div>
      )}
    </>
  )
}

function ultimoDia(mes: string) {
  const [a, m] = mes.split('-').map(Number)
  return new Date(a, m, 0).getDate()
}

export default async function BitacoraPage({
  searchParams,
}: {
  searchParams: Promise<{ hoja?: string; mes?: string; nave?: string; ok?: string; error?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const supabase = await createClient()
  const esCoord = quien.rol === 'coordinador_sgi'
  const hoja = ['recibo', 'carga', 'verificacion'].includes(sp.hoja ?? '') ? (sp.hoja as string) : 'recibo'
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })
  const mes = /^\d{4}-\d{2}$/.test(sp.mes ?? '') ? (sp.mes as string) : hoy.slice(0, 7)
  const desde = mes + '-01'
  const hasta = mes + '-' + String(ultimoDia(mes)).padStart(2, '0')
  const nave = sp.nave === 'N1' || sp.nave === 'N2' ? sp.nave : ''

  const [{ data: cliData }, { data: proyData }] = await Promise.all([
    supabase.from('sgd_clientes').select('id, nombre').order('nombre'),
    supabase.from('sgd_proyectos').select('id, cliente_id, nombre').order('nombre'),
  ])
  const catClientes = (cliData ?? []) as { id: string; nombre: string }[]
  const catProyectos = (proyData ?? []) as { id: string; cliente_id: string; nombre: string }[]

  let qr = supabase
    .from('fsg65_recibos')
    .select('id, fecha, hora_inicio, nave, cliente, proyecto, cant_documento, cant_contada, diferencia, producto, lotes, resultado, decision, desviacion, accion_inmediata, folio_psg02, inspecciono_nombre, verificado_nombre, verificado_en')
    .gte('fecha', desde)
    .lte('fecha', hasta)
    .order('fecha', { ascending: false })
    .order('creado_en', { ascending: false })
  let qc = supabase
    .from('fsg65_cargas')
    .select('id, fecha, hora_inicio, nave, cliente, proyecto, cant_documento, cant_contada, diferencia, producto, lotes, embarque, montacargas, resultado, desviacion, correccion, folio_psg02, libero_nombre, monitoreo_nombre, verificado_nombre, verificado_en')
    .gte('fecha', desde)
    .lte('fecha', hasta)
    .order('fecha', { ascending: false })
    .order('creado_en', { ascending: false })
  if (nave) {
    qr = qr.eq('nave', nave)
    qc = qc.eq('nave', nave)
  }
  const [{ data: rd }, { data: cd }, { data: vd }] = await Promise.all([
    qr,
    qc,
    supabase.from('fsg65_verificaciones').select('*').order('semana_del', { ascending: false }).limit(30),
  ])
  const recibos = (rd ?? []) as Recibo[]
  const cargas = (cd ?? []) as Carga[]
  const verifs = (vd ?? []) as Verif[]

  const recDesv = recibos.filter((r) => r.resultado === 'CON DESVIACIÓN').length
  const cargDet = cargas.filter((c) => c.resultado === 'DETENIDO').length
  const sinVerif = recibos.filter((r) => !r.verificado_en).length + cargas.filter((c) => !c.verificado_en).length

  const tab = (h: string, label: string) => (
    <Link
      href={RUTA + '?hoja=' + h + '&mes=' + mes + (nave ? '&nave=' + nave : '')}
      className={'rounded-md px-3 py-1.5 text-[12px] ' + (hoja === h ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')}
    >
      {label}
    </Link>
  )

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo={RUTA}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[14px] font-medium text-by-gray-dark">FSG-65 Bitácora de inspección en recibo y embarque</p>
          <p className="text-[12px] text-by-gray-light">PBAL-01 (recibo, criterios FSG-64) y PBAL-05 (embarques, PCC 2 del FSG-51 Plan HACCP)</p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            {tab('recibo', 'A. Recibo')}
            {tab('carga', 'B. Carga PCC 2')}
            {tab('verificacion', 'Verificación SGI')}
          </div>
          <form method="get" action={RUTA} className="flex flex-wrap items-center gap-2">
            <input type="hidden" name="hoja" value={hoja} />
            <input type="month" name="mes" defaultValue={mes} className={INPUT} />
            <select name="nave" defaultValue={nave} className={INPUT}>
              <option value="">Ambas naves</option>
              <option value="N1">Nave 1</option>
              <option value="N2">Nave 2</option>
            </select>
            <button type="submit" className="rounded-md bg-by-accent px-3 py-1.5 text-[12px] text-white">
              Filtrar
            </button>
          </form>
        </div>

        {sp.ok && <div className="rounded-lg border border-[#3fae7a]/40 bg-[#e6f0ea] px-4 py-2.5 text-[12.5px] text-[#2f7a54]">{sp.ok}</div>}
        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard titulo="Recibos del mes" valor={String(recibos.length)} detalle={recDesv + ' con desviación'} tono="teal" />
          <KpiCard titulo="Cargas PCC 2" valor={String(cargas.length)} detalle="100% monitoreadas" tono="green" />
          <KpiCard titulo="Cargas detenidas" valor={String(cargDet)} detalle="tolerancia cero" tono={cargDet > 0 ? 'red' : 'violet'} />
          <KpiCard titulo="Sin verificar" valor={String(sinVerif)} detalle="por el Coordinador del SGI" tono={sinVerif > 0 ? 'amber' : 'dark'} />
        </div>

        {hoja === 'recibo' && (
          <>
            <details className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
              <summary className="cursor-pointer text-[13px] font-semibold text-[#142e2b]">+ Nuevo recibo (Sección A)</summary>
              <p className="mt-2 text-[11.5px] text-by-gray-light">
                Llenar en cada arribo (la hora se registra sola al guardar), antes y durante la descarga (FSG-64). C = Cumple, NC = No cumple, NA = No aplica. Cualquier NC o diferencia contra la factura: avisa al Supervisor de almacén, quien avisa al cliente.
              </p>
              <form action={guardarRecibo} className="mt-3 flex flex-col gap-3">
                <div className="grid gap-2 md:grid-cols-4">
                  <Campo label="Fecha" name="fecha" tipo="date" requerido defecto={hoy} />
                  <Naves />
                  <ClienteProyecto clientes={catClientes} proyectos={catProyectos} />
                  <Campo label="Producto" name="producto" requerido />
                  <Campo label="Lote(s)" name="lotes" />
                  <Campo label="Cant. tarimas / bultos" name="cantidad" />
                  <Campo label="No. entrada / factura / packing list" name="documento" />
                  <Campo label="Línea de transporte" name="linea_transporte" />
                  <Campo label="Placas caja" name="placas" />
                  <Campo label="No. sello" name="sello" />
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <Criterio label="Sello íntegro y coincide con documentos" name="c_sello" />
                  <Criterio label="Caja sin plagas" name="c_caja_plagas" />
                  <Criterio label="Caja sin olores" name="c_caja_olores" />
                  <Criterio label="Caja sin claros de luz" name="c_caja_claros" />
                  <Criterio label="Caja sin madera, metales, plásticos o materia extraña" name="c_caja_extrana" />
                  <Criterio label="Cantidad coincide con etiqueta / packing list" name="c_cantidad" />
                  <Criterio label="Tarima emplayada, alineada, sin empaque dañado" name="c_tarima_emplayada" />
                  <Criterio label="Tarima sin plagas" name="c_tarima_plagas" />
                  <Criterio label="Tarima con etiqueta PID" name="c_tarima_pid" />
                  <Criterio label="Granel: sin humedad ni daño físico" name="c_granel_humedad" />
                  <Criterio label="Granel: sin plagas" name="c_granel_plagas" />
                </div>
                <Bloques carga={false} />
                <div className="grid gap-2 md:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light md:col-span-2">
                    Descripción de la desviación (obligatoria si hay NC)
                    <textarea name="desviacion" rows={2} className={INPUT} />
                  </label>
                  <Campo label="Acción inmediata" name="accion_inmediata" />
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Decisión final (obligatoria si hay NC)
                    <select name="decision" defaultValue="" className={INPUT}>
                      <option value="">—</option>
                      <option value="ACEPTADO">Aceptado</option>
                      <option value="ACEPTADO POR CLIENTE CON DESVIACIÓN">Aceptado por cliente con desviación</option>
                      <option value="RECHAZADO">Rechazado</option>
                    </select>
                  </label>
                  <Campo label="Aviso al cliente (quién / hora)" name="aviso_cliente" />
                  <Campo label="Folio PSG-02" name="folio_psg02" />
                </div>
                <div>
                  <button type="submit" className="rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-5 py-2 text-[13px] font-medium text-white shadow-sm">
                    Guardar recibo
                  </button>
                </div>
              </form>
            </details>

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left">Fecha</th>
                    <th className="px-3 py-2 text-left">Nave</th>
                    <th className="px-3 py-2 text-left">Cliente / producto / lote</th>
                    <th className="px-3 py-2 text-left">Resultado</th>
                    <th className="px-3 py-2 text-left">Llenó (usuario)</th>
                    <th className="px-3 py-2 text-left">Verificó SGI</th>
                    <th className="px-3 py-2 text-left">PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {recibos.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-by-gray-light">
                        Sin recibos en este periodo.
                      </td>
                    </tr>
                  )}
                  {recibos.map((r) => (
                    <tr key={r.id} className="border-t border-black/5 align-top">
                      <td className="px-3 py-2">{r.fecha}{r.hora_inicio ? ' ' + r.hora_inicio.slice(0, 5) : ''}</td>
                      <td className="px-3 py-2">{r.nave}</td>
                      <td className="px-3 py-2">
                        <p className="font-medium text-by-gray-dark">{r.cliente}</p>
                        <p className="text-[11.5px] text-by-gray-light">
                          {r.proyecto ? r.proyecto + ' · ' : ''}
                          {r.producto}
                          {r.lotes ? ' · ' + r.lotes : ''}
                        </p>
                        {r.diferencia !== null && r.diferencia !== 0 && (
                          <p className="mt-1 text-[11.5px] text-red-600">
                            Diferencia: {r.diferencia} (documento {r.cant_documento}, contado {r.cant_contada})
                          </p>
                        )}
                        {r.desviacion && (
                          <p className="mt-1 text-[11.5px] text-red-600">
                            {r.desviacion}
                            {r.accion_inmediata ? ' → ' + r.accion_inmediata : ''}
                            {r.decision ? ' (' + r.decision + ')' : ''}
                            {r.folio_psg02 ? ' · PSG-02 ' + r.folio_psg02 : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Resultado r={r.resultado} />
                      </td>
                      <td className="px-3 py-2 text-by-gray-light">{r.inspecciono_nombre}</td>
                      <td className="px-3 py-2 text-by-gray-light">{r.verificado_en ? r.verificado_nombre + ' · ' + r.verificado_en.slice(0, 10) : 'Pendiente'}</td>
                      <td className="px-3 py-2">
                        <Link href={RUTA + '/imprimir/recibo/' + r.id} className="text-by-accent underline">
                          PDF
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {hoja === 'carga' && (
          <>
            <details className="rounded-xl border border-[#d99a1f]/40 bg-gradient-to-b from-amber-50 to-white p-4 shadow-sm">
              <summary className="cursor-pointer text-[13px] font-semibold text-[#142e2b]">+ Nueva carga (Sección B · PCC 2)</summary>
              <p className="mt-2 text-[11.5px] text-by-gray-light">
                Límite crítico con tolerancia cero: se monitorea el 100% de las cargas, antes y durante la maniobra. Un solo NC detiene la carga: separar y limpiar el producto o equipo afectado, aplicar PSG-02 y avisar a control de plagas (MSG-09) si hay plagas. No se permite NA.
              </p>
              <form action={guardarCarga} className="mt-3 flex flex-col gap-3">
                <div className="grid gap-2 md:grid-cols-4">
                  <Campo label="Fecha" name="fecha" tipo="date" requerido defecto={hoy} />
                  <Naves />
                  <ClienteProyecto clientes={catClientes} proyectos={catProyectos} />
                  <Campo label="Producto" name="producto" requerido />
                  <Campo label="Lote(s)" name="lotes" />
                  <Campo label="No. tarimas" name="tarimas" />
                  <Campo label="No. embarque / remisión" name="embarque" />
                  <Campo label="Línea de transporte" name="linea_transporte" />
                  <Campo label="Placas caja" name="placas" />
                  <Campo label="No. sello" name="sello" />
                </div>
                <div className="grid gap-2 md:grid-cols-2">
                  <Criterio na={false} label="FÍSICO · Tarimas sin desprendimientos (madera, plástico, metal), revisión con lámpara" name="c_fisico_tarimas" />
                  <Criterio na={false} label="FÍSICO · Uñas del montacargas sin materia extraña (antes de la maniobra)" name="c_fisico_unas" />
                  <Criterio na={false} label="QUÍMICO · Montacargas sin fugas de aceite hidráulico ni líquido de batería" name="c_quimico" />
                  <Criterio na={false} label="BIOLÓGICO · Producto y tarimas sin plagas" name="c_biologico" />
                </div>
                <Bloques carga />
                <div className="grid gap-2 md:grid-cols-2">
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light md:col-span-2">
                    Descripción de la desviación (obligatoria si hay NC)
                    <textarea name="desviacion" rows={2} className={INPUT} />
                  </label>
                  <Campo label="Corrección / acción inmediata" name="correccion" />
                  <Campo label="Cant. producto afectado" name="cantidad_afectada" />
                  <Campo label="Folio PSG-02" name="folio_psg02" />
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Aviso a control de plagas MSG-09
                    <select name="aviso_plagas" defaultValue="NA" className={INPUT}>
                      <option value="NA">NA</option>
                      <option value="SÍ">SÍ</option>
                      <option value="NO">NO</option>
                    </select>
                  </label>
                  <Campo label="Liberó la carga tras la corrección (nombre)" name="libero_nombre" />
                </div>
                <div>
                  <button type="submit" className="rounded-md bg-gradient-to-r from-[#d99a1f] to-[#3fae7a] px-5 py-2 text-[13px] font-medium text-white shadow-sm">
                    Guardar carga
                  </button>
                </div>
              </form>
            </details>

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left">Fecha</th>
                    <th className="px-3 py-2 text-left">Nave</th>
                    <th className="px-3 py-2 text-left">Cliente / producto / embarque</th>
                                        <th className="px-3 py-2 text-left">PCC 2</th>
                    <th className="px-3 py-2 text-left">Llenó (usuario)</th>
                    <th className="px-3 py-2 text-left">Verificó SGI</th>
                    <th className="px-3 py-2 text-left">PDF</th>
                  </tr>
                </thead>
                <tbody>
                  {cargas.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-4 text-center text-by-gray-light">
                        Sin cargas en este periodo.
                      </td>
                    </tr>
                  )}
                  {cargas.map((c) => (
                    <tr key={c.id} className="border-t border-black/5 align-top">
                      <td className="px-3 py-2">{c.fecha}{c.hora_inicio ? ' ' + c.hora_inicio.slice(0, 5) : ''}</td>
                      <td className="px-3 py-2">{c.nave}</td>
                      <td className="px-3 py-2">
                        <p className="font-medium text-by-gray-dark">{c.cliente}</p>
                        <p className="text-[11.5px] text-by-gray-light">
                          {c.proyecto ? c.proyecto + ' · ' : ''}
                          {c.producto}
                          {c.lotes ? ' · ' + c.lotes : ''}
                          {c.embarque ? ' · ' + c.embarque : ''}
                        </p>
                        {c.diferencia !== null && c.diferencia !== 0 && (
                          <p className="mt-1 text-[11.5px] text-red-600">
                            Diferencia: {c.diferencia} (documento {c.cant_documento}, contado {c.cant_contada})
                          </p>
                        )}
                        {c.desviacion && (
                          <p className="mt-1 text-[11.5px] text-red-600">
                            {c.desviacion}
                            {c.correccion ? ' → ' + c.correccion : ''}
                            {c.folio_psg02 ? ' · PSG-02 ' + c.folio_psg02 : ''}
                            {c.libero_nombre ? ' · Liberó: ' + c.libero_nombre : ''}
                          </p>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <Resultado r={c.resultado} />
                      </td>
                      <td className="px-3 py-2 text-by-gray-light">{c.monitoreo_nombre}</td>
                      <td className="px-3 py-2 text-by-gray-light">{c.verificado_en ? c.verificado_nombre + ' · ' + c.verificado_en.slice(0, 10) : 'Pendiente'}</td>
                      <td className="px-3 py-2">
                        <Link href={RUTA + '/imprimir/carga/' + c.id} className="text-by-accent underline">
                          PDF
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {hoja === 'verificacion' && (
          <>
            {esCoord ? (
              <div className="rounded-xl border border-[#6d5bd0]/30 bg-gradient-to-b from-[#6d5bd0]/10 to-white p-4 shadow-sm">
                <p className="text-[13px] font-semibold text-[#142e2b]">Verificación semanal del Coordinador del SGI</p>
                <p className="mt-1 text-[11.5px] text-by-gray-light">
                  Al guardar, la app cuenta los recibos y cargas del periodo y los marca como verificados.
                </p>
                <form action={guardarVerificacion} className="mt-3 grid gap-2 md:grid-cols-4">
                  <Campo label="Semana del" name="semana_del" tipo="date" requerido />
                  <Campo label="Al" name="al" tipo="date" requerido />
                  <Naves />
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Registros completos y firmados
                    <select name="registros_completos" required defaultValue="" className={INPUT}>
                      <option value="" disabled>
                        —
                      </option>
                      <option value="SÍ">SÍ</option>
                      <option value="NO">NO</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                    Acciones correctivas documentadas y cerradas
                    <select name="acciones_cerradas" required defaultValue="" className={INPUT}>
                      <option value="" disabled>
                        —
                      </option>
                      <option value="SÍ">SÍ</option>
                      <option value="NO">NO</option>
                      <option value="NA">NA</option>
                    </select>
                  </label>
                  <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light md:col-span-3">
                    Observaciones / hallazgos
                    <input name="observaciones" className={INPUT} />
                  </label>
                  <div className="md:col-span-4">
                    <button type="submit" className="rounded-md bg-gradient-to-r from-[#6d5bd0] to-[#2296ad] px-5 py-2 text-[13px] font-medium text-white shadow-sm">
                      Guardar verificación
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="rounded-xl border border-black/5 bg-white p-4 text-[12.5px] text-by-gray-light">La verificación semanal la captura el Coordinador del SGI.</div>
            )}

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr>
                    <th className="px-3 py-2 text-left">Periodo</th>
                    <th className="px-3 py-2 text-left">Nave</th>
                    <th className="px-3 py-2 text-left">Recibos</th>
                    <th className="px-3 py-2 text-left">Cargas PCC 2</th>
                    <th className="px-3 py-2 text-left">Detenidas</th>
                    <th className="px-3 py-2 text-left">Completos</th>
                    <th className="px-3 py-2 text-left">Acciones cerradas</th>
                    <th className="px-3 py-2 text-left">Observaciones</th>
                    <th className="px-3 py-2 text-left">Verificó</th>
                  </tr>
                </thead>
                <tbody>
                  {verifs.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-3 py-4 text-center text-by-gray-light">
                        Todavía no hay verificaciones.
                      </td>
                    </tr>
                  )}
                  {verifs.map((v) => (
                    <tr key={v.id} className="border-t border-black/5">
                      <td className="px-3 py-2">
                        {v.semana_del} a {v.al}
                      </td>
                      <td className="px-3 py-2">{v.nave}</td>
                      <td className="px-3 py-2">{v.recibos}</td>
                      <td className="px-3 py-2">{v.cargas}</td>
                      <td className={'px-3 py-2 ' + (v.detenidas > 0 ? 'font-medium text-red-600' : '')}>{v.detenidas}</td>
                      <td className="px-3 py-2">{v.registros_completos}</td>
                      <td className="px-3 py-2">{v.acciones_cerradas}</td>
                      <td className="px-3 py-2 text-by-gray-light">{v.observaciones ?? ''}</td>
                      <td className="px-3 py-2 text-by-gray-light">{v.verifico_nombre}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
