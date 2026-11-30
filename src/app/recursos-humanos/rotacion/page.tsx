import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'

const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']
const META = 0.15

type Mes = {
  anio: number
  mes: number
  plantilla_inicio: number
  plantilla_fin: number
  plantilla_promedio: number
  bajas: number
  rotacion: number | null
  semaforo: string | null
}

function colorSemaforo(s: string | null) {
  if (s === 'ROJO') return { barra: 'bg-red-500', chip: 'bg-red-50 text-red-600' }
  if (s === 'ATENCION') return { barra: 'bg-amber-400', chip: 'bg-amber-50 text-amber-700' }
  if (s === 'VERDE') return { barra: 'bg-[#3d6b53]', chip: 'bg-[#e6f0ea] text-[#3d6b53]' }
  return { barra: 'bg-black/10', chip: 'bg-black/5 text-by-gray' }
}

export default async function RotacionPage({
  searchParams,
}: {
  searchParams: Promise<{ anio?: string }>
}) {
  const quien = await requerirUsuario()
  const { anio: anioParam } = await searchParams
  const anio = Number(anioParam) || new Date().getFullYear()
  const supabase = await createClient()

  const { data } = await supabase
    .from('rrhh_rotacion_mensual')
    .select('anio, mes, plantilla_inicio, plantilla_fin, plantilla_promedio, bajas, rotacion, semaforo')
    .order('anio')
    .order('mes')

  const todos = (data ?? []) as Mes[]
  const anios = Array.from(new Set(todos.map((m) => m.anio)))
  const meses = todos.filter((m) => m.anio === anio)
  const medidos = meses.filter((m) => m.rotacion !== null)
  const bajasAnio = medidos.reduce((s, m) => s + m.bajas, 0)
  const promedioAnio =
    medidos.length > 0 ? medidos.reduce((s, m) => s + Number(m.plantilla_promedio), 0) / medidos.length : 0
  const rotacionAcum = promedioAnio > 0 ? (bajasAnio / promedioAnio) * 100 : 0
  const maxRot = Math.max(META, ...medidos.map((m) => Number(m.rotacion)))

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/recursos-humanos/rotacion">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[14px] font-medium text-by-gray-dark">Indicador de rotación de personal</p>
          <div className="flex gap-2">
            {anios.map((a) => (
              <Link
                key={a}
                href={'/recursos-humanos/rotacion?anio=' + a}
                className={
                  'rounded-md px-3 py-1.5 text-[12px] ' +
                  (a === anio ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')
                }
              >
                {a}
              </Link>
            ))}
          </div>
        </div>

        {todos.length === 0 && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">
            No hay información de rotación disponible para tu usuario.
          </div>
        )}

        {todos.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <KpiCard titulo="Meta mensual" valor={'≤ ' + META * 100 + '%'} detalle="rotación máxima aceptable" tono="teal" />
              <KpiCard titulo={'Bajas en ' + anio} valor={String(bajasAnio)} detalle="en meses medidos" tono="dark" />
              <KpiCard titulo="Plantilla promedio" valor={promedioAnio.toFixed(1)} detalle="personas en el año" tono="green" />
              <KpiCard
                titulo="Rotación acumulada"
                valor={rotacionAcum.toFixed(1) + '%'}
                detalle="bajas entre plantilla promedio"
                tono={rotacionAcum > META * 100 ? 'red' : 'violet'}
              />
            </div>

            <div className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
              <p className="mb-3 text-[13px] font-semibold text-[#142e2b]">Rotación mensual vs meta</p>
              <div className="relative flex h-44 items-end gap-2 border-b border-black/10">
                <div
                  className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-red-400"
                  style={{ bottom: (META / (maxRot * 1.1)) * 100 + '%' }}
                >
                  <span className="absolute -top-4 right-0 text-[10px] text-red-500">Meta {META * 100}%</span>
                </div>
                {meses.map((m) => {
                  const r = m.rotacion === null ? 0 : Number(m.rotacion)
                  return (
                    <div key={m.mes} className="flex h-full flex-1 flex-col items-center justify-end">
                      <span className="mb-1 text-[10px] text-by-gray-dark">
                        {m.rotacion === null ? '' : (r * 100).toFixed(1) + '%'}
                      </span>
                      <div
                        className={'w-full rounded-t ' + colorSemaforo(m.semaforo).barra}
                        style={{ height: (r / (maxRot * 1.1)) * 100 + '%' }}
                      />
                    </div>
                  )
                })}
              </div>
              <div className="mt-1 flex gap-2">
                {meses.map((m) => (
                  <span key={m.mes} className="flex-1 text-center text-[10.5px] text-by-gray-light">
                    {MESES[m.mes - 1]}
                  </span>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#3fae7a]/30 bg-white shadow-sm">
              <table className="w-full text-[12.5px]">
                <thead>
                  <tr className="border-b border-black/5 text-left text-[11px] uppercase tracking-wide text-by-gray">
                    <th className="px-3 py-2">Mes</th>
                    <th className="px-3 py-2 text-right">Plantilla inicio</th>
                    <th className="px-3 py-2 text-right">Plantilla fin</th>
                    <th className="px-3 py-2 text-right">Promedio</th>
                    <th className="px-3 py-2 text-right">Bajas</th>
                    <th className="px-3 py-2 text-right">Rotación</th>
                    <th className="px-3 py-2">Semáforo</th>
                  </tr>
                </thead>
                <tbody>
                  {meses.map((m) => (
                    <tr key={m.mes} className="border-b border-black/5 last:border-0">
                      <td className="px-3 py-2">{MESES[m.mes - 1]}</td>
                      <td className="px-3 py-2 text-right">{m.plantilla_inicio}</td>
                      <td className="px-3 py-2 text-right">{m.plantilla_fin}</td>
                      <td className="px-3 py-2 text-right">{Number(m.plantilla_promedio).toFixed(1)}</td>
                      <td className="px-3 py-2 text-right">{m.bajas}</td>
                      <td className="px-3 py-2 text-right">
                        {m.rotacion === null ? '—' : (Number(m.rotacion) * 100).toFixed(1) + '%'}
                      </td>
                      <td className="px-3 py-2">
                        {m.semaforo && (
                          <span className={'rounded-full px-2 py-0.5 text-[11px] ' + colorSemaforo(m.semaforo).chip}>
                            {m.semaforo === 'ATENCION' ? 'Atención' : m.semaforo === 'ROJO' ? 'Rojo' : 'Verde'}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-[11px] text-by-gray-light">
              Rotación = bajas del mes entre la plantilla promedio (inicio y fin del mes). Verde: menos de 10%. Atención:
              de 10% a 15%. Rojo: más de 15%. Se calcula automáticamente con las altas y bajas del listado de personal.
            </p>
          </>
        )}
      </div>
    </AppShell>
  )
}
