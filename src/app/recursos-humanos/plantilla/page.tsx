import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const fecha = (d: string | null) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—'

type Cumplimiento = { fecha_corte: string; autorizado: number; real: number }
type PuestoVsReal = { puesto: string; autorizado: number; real: number; diferencia: number; estatus_puesto: string }
type Empleado = {
  id: string
  nombre: string
  puesto: string | null
  empresa: string | null
  fecha_alta: string | null
  fecha_baja: string | null
  estatus: string
  escolaridad: string | null
  observaciones: string | null
}

export default async function PlantillaPage({
  searchParams,
}: {
  searchParams: Promise<{ ver?: string }>
}) {
  const quien = await requerirUsuario()
  const { ver } = await searchParams
  const filtro = ver === 'baja' || ver === 'todos' ? ver : 'alta'
  const supabase = await createClient()

  const [{ data: cumplRaw }, { data: puestosRaw }, { data: empRaw }] = await Promise.all([
    supabase
      .from('rrhh_cumplimiento_plantilla')
      .select('fecha_corte, autorizado, real')
      .order('fecha_corte', { ascending: false }),
    supabase
      .from('rrhh_plantilla_vs_real')
      .select('puesto, autorizado, real, diferencia, estatus_puesto')
      .order('puesto'),
    supabase
      .from('rrhh_empleados')
      .select('id, nombre, puesto, empresa, fecha_alta, fecha_baja, estatus, escolaridad, observaciones')
      .order('nombre'),
  ])

  const cumplimientos = (cumplRaw ?? []) as Cumplimiento[]
  const puestos = (puestosRaw ?? []) as PuestoVsReal[]
  const empleados = (empRaw ?? []) as Empleado[]

  const autorizado = puestos.reduce((s, p) => s + p.autorizado, 0)
  const real = puestos.reduce((s, p) => s + p.real, 0)
  const pct = autorizado > 0 ? (real / autorizado) * 100 : 0
  const altas = empleados.filter((e) => e.estatus === 'Alta').length
  const bajas = empleados.filter((e) => e.estatus === 'Baja').length
  const lista = empleados.filter((e) => filtro === 'todos' || e.estatus === (filtro === 'baja' ? 'Baja' : 'Alta'))
  const sinAcceso = puestos.length === 0 && empleados.length === 0

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/plantilla">
      <div className="flex flex-col gap-4">
        <p className="text-[14px] font-medium text-by-gray-dark">Plantilla de personal</p>

        {sinAcceso && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">
            No hay información de plantilla disponible para tu usuario.
          </div>
        )}

        {!sinAcceso && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {[
                { t: 'Plantilla autorizada', v: String(autorizado) },
                { t: 'Plantilla real', v: String(real) },
                { t: 'Cumplimiento de plantilla', v: pct.toFixed(1) + '%' },
                { t: 'Personal activo / bajas', v: altas + ' / ' + bajas },
              ].map((k) => (
                <div key={k.t} className="rounded-xl border border-black/5 bg-white p-4">
                  <p className="text-[11px] uppercase tracking-wide text-by-gray-light">{k.t}</p>
                  <p className="mt-1 text-[22px] font-semibold text-by-gray-dark">{k.v}</p>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white">
              <p className="px-3 pt-3 text-[13px] font-medium text-by-gray-dark">Plantilla autorizada vs real por puesto</p>
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/5 text-left text-[11px] uppercase tracking-wide text-by-gray">
                    <th className="px-3 py-2">Puesto</th>
                    <th className="px-3 py-2 text-right">Autorizado</th>
                    <th className="px-3 py-2 text-right">Real</th>
                    <th className="px-3 py-2 text-right">Diferencia</th>
                    <th className="px-3 py-2">Estatus del puesto</th>
                  </tr>
                </thead>
                <tbody>
                  {puestos
                    .filter((p) => p.autorizado > 0 || p.real > 0)
                    .map((p) => (
                      <tr key={p.puesto} className="border-b border-black/5 last:border-0">
                        <td className="px-3 py-2">{p.puesto}</td>
                        <td className="px-3 py-2 text-right">{p.autorizado}</td>
                        <td className="px-3 py-2 text-right">{p.real}</td>
                        <td
                          className={
                            'px-3 py-2 text-right font-medium ' +
                            (p.diferencia < 0 ? 'text-red-600' : p.diferencia > 0 ? 'text-amber-700' : 'text-[#3d6b53]')
                          }
                        >
                          {p.diferencia > 0 ? '+' + p.diferencia : p.diferencia}
                        </td>
                        <td className="px-3 py-2">{p.estatus_puesto}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>

            {cumplimientos.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-black/5 bg-white">
                <p className="px-3 pt-3 text-[13px] font-medium text-by-gray-dark">Histórico de cumplimiento de plantilla</p>
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr className="border-b border-black/5 text-left text-[11px] uppercase tracking-wide text-by-gray">
                      <th className="px-3 py-2">Fecha de corte</th>
                      <th className="px-3 py-2 text-right">Autorizado</th>
                      <th className="px-3 py-2 text-right">Real</th>
                      <th className="px-3 py-2 text-right">Cumplimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cumplimientos.map((c) => (
                      <tr key={c.fecha_corte} className="border-b border-black/5 last:border-0">
                        <td className="px-3 py-2">{fecha(c.fecha_corte)}</td>
                        <td className="px-3 py-2 text-right">{c.autorizado}</td>
                        <td className="px-3 py-2 text-right">{c.real}</td>
                        <td className="px-3 py-2 text-right">
                          {c.autorizado > 0 ? ((c.real / c.autorizado) * 100).toFixed(1) + '%' : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-black/5 bg-white">
              <div className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3">
                <p className="text-[13px] font-medium text-by-gray-dark">Listado de personal</p>
                <div className="flex gap-2">
                  {[
                    { k: 'alta', l: 'Activos' },
                    { k: 'baja', l: 'Bajas' },
                    { k: 'todos', l: 'Todos' },
                  ].map((f) => (
                    <a
                      key={f.k}
                      href={'/recursos-humanos/plantilla?ver=' + f.k}
                      className={
                        'rounded-md px-3 py-1.5 text-[12px] ' +
                        (filtro === f.k
                          ? 'border border-by-accent bg-white text-by-accent'
                          : 'bg-white text-by-gray-light')
                      }
                    >
                      {f.l}
                    </a>
                  ))}
                </div>
              </div>
              <table className="mt-2 w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/5 text-left text-[11px] uppercase tracking-wide text-by-gray">
                    <th className="px-3 py-2">Nombre</th>
                    <th className="px-3 py-2">Puesto</th>
                    <th className="px-3 py-2">Empresa</th>
                    <th className="px-3 py-2">Alta</th>
                    <th className="px-3 py-2">Baja</th>
                    <th className="px-3 py-2">Estatus</th>
                    <th className="px-3 py-2">Escolaridad</th>
                  </tr>
                </thead>
                <tbody>
                  {lista.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-3 py-6 text-center text-by-gray">
                        Sin registros.
                      </td>
                    </tr>
                  )}
                  {lista.map((e) => (
                    <tr key={e.id} className="border-b border-black/5 last:border-0" title={e.observaciones ?? undefined}>
                      <td className="px-3 py-2">
                        {e.nombre}
                        {e.observaciones ? <span className="ml-1 text-amber-700">*</span> : null}
                      </td>
                      <td className="px-3 py-2">{e.puesto ?? '—'}</td>
                      <td className="px-3 py-2">{e.empresa ?? '—'}</td>
                      <td className="px-3 py-2">{fecha(e.fecha_alta)}</td>
                      <td className="px-3 py-2">{fecha(e.fecha_baja)}</td>
                      <td className="px-3 py-2">
                        <span
                          className={
                            'rounded-full px-2 py-0.5 text-[11px] ' +
                            (e.estatus === 'Alta' ? 'bg-[#e6f0ea] text-[#3d6b53]' : 'bg-black/5 text-by-gray')
                          }
                        >
                          {e.estatus}
                        </span>
                      </td>
                      <td className="px-3 py-2">{e.escolaridad ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="px-3 pb-3 pt-2 text-[11px] text-by-gray-light">
                * Registro con datos incompletos en el listado original (fecha de alta o de baja faltante).
              </p>
            </div>
          </>
        )}
      </div>
    </AppShell>
  )
}
