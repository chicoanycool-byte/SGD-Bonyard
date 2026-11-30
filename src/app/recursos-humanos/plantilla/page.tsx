import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import PlantillaEditor, { type Empleado, type PuestoFila } from './PlantillaEditor'

const fecha = (d: string | null) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—'

type Cumplimiento = { fecha_corte: string; autorizado: number; real: number }

export default async function PlantillaPage() {
  const quien = await requerirUsuario()
  const supabase = await createClient()
  const puede =
    quien.rol === 'coordinador_sgi' || (quien.puesto ?? '').toLowerCase().startsWith('coordinador de rrhh')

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
  const puestos = (puestosRaw ?? []) as PuestoFila[]
  const empleados = (empRaw ?? []) as Empleado[]

  const autorizado = puestos.reduce((s, p) => s + p.autorizado, 0)
  const real = puestos.reduce((s, p) => s + p.real, 0)
  const pct = autorizado > 0 ? (real / autorizado) * 100 : 0
  const altas = empleados.filter((e) => e.estatus === 'Alta').length
  const bajas = empleados.filter((e) => e.estatus === 'Baja').length
  const faltan = puestos.filter((p) => p.diferencia < 0).reduce((s, p) => s + -p.diferencia, 0)
  const sinAcceso = puestos.length === 0 && empleados.length === 0

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/plantilla">
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[14px] font-medium text-by-gray-dark">Plantilla de personal</p>
          {puede && (
            <p className="text-[11.5px] text-by-gray-light">
              Al guardar cambios, los indicadores Cumplimiento de plantilla y Rotación de personal se actualizan solos.
            </p>
          )}
        </div>

        {sinAcceso && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">
            No hay información de plantilla disponible para tu usuario.
          </div>
        )}

        {!sinAcceso && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard titulo="Plantilla autorizada" valor={String(autorizado)} detalle="puestos autorizados" tono="teal" />
              <KpiCard titulo="Plantilla real" valor={String(real)} detalle={faltan + ' vacante(s) por cubrir'} tono="green" />
              <KpiCard
                titulo="Cumplimiento de plantilla"
                valor={pct.toFixed(1) + '%'}
                detalle="meta: 90% o más"
                tono={pct >= 90 ? 'violet' : 'red'}
              />
              <KpiCard titulo="Activos / bajas" valor={altas + ' / ' + bajas} detalle="histórico registrado" tono="dark" />
            </div>

            <PlantillaEditor puede={puede} empleados={empleados} puestos={puestos} />

            {cumplimientos.length > 0 && (
              <div className="overflow-x-auto rounded-xl border border-[#6d5bd0]/30 bg-white shadow-sm">
                <div className="rounded-t-xl bg-gradient-to-r from-[#6d5bd0] to-[#9a8cf0] px-3 py-2">
                  <p className="text-[13px] font-semibold text-white">Histórico de cumplimiento de plantilla</p>
                </div>
                <table className="w-full text-[12.5px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wide">
                      <th className="px-3 py-2">Fecha de corte</th>
                      <th className="px-3 py-2 text-right">Autorizado</th>
                      <th className="px-3 py-2 text-right">Real</th>
                      <th className="px-3 py-2 text-right">Cumplimiento</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cumplimientos.map((c) => (
                      <tr key={c.fecha_corte}>
                        <td className="px-3 py-2">{fecha(c.fecha_corte)}</td>
                        <td className="px-3 py-2 text-right">{c.autorizado}</td>
                        <td className="px-3 py-2 text-right">{c.real}</td>
                        <td className="px-3 py-2 text-right font-medium">
                          {c.autorizado > 0 ? ((c.real / c.autorizado) * 100).toFixed(1) + '%' : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
