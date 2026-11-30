import Link from 'next/link'
import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { registrarFormacion } from './actions'

const RUTA = '/recursos-humanos/formacion'
const INPUT = 'rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark'

type Est = { empleado_id: string; nombre: string; puesto: string; curso_id: string; curso: string; grupo: string; orden: number; ultima: string | null }
type Curso = { id: string; nombre: string; grupo: string; orden: number }
type Emp = { id: string; nombre: string; puesto: string }

function pct(a: number, b: number) {
  return b === 0 ? 0 : Math.round((a / b) * 100)
}

function Barra({ valor }: { valor: number }) {
  const color = valor >= 90 ? 'bg-[#3fae7a]' : valor >= 60 ? 'bg-[#d99a1f]' : 'bg-red-500'
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 overflow-hidden rounded-full bg-black/10">
        <div className={'h-full ' + color} style={{ width: valor + '%' }} />
      </div>
      <span className="text-[12px] text-by-gray-dark">{valor}%</span>
    </div>
  )
}

export default async function FormacionPage({
  searchParams,
}: {
  searchParams: Promise<{ vista?: string; ok?: string; error?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const supabase = await createClient()
  const vista = sp.vista === 'cursos' ? 'cursos' : 'personas'
  const hoy = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' })

  const { data: g } = await supabase.rpc('rrhh_es_gestor')
  const gestor = g === true

  const [{ data: ed }, { data: empd }, { data: cd }] = await Promise.all([
    supabase.from('rrhh_formacion_estado').select('empleado_id, nombre, puesto, curso_id, curso, grupo, orden, ultima').eq('estatus', 'Alta').order('nombre').order('orden').limit(5000),
    supabase.from('rrhh_empleados').select('id, nombre, puesto').eq('estatus', 'Alta').order('nombre'),
    supabase.from('rrhh_formacion_cursos').select('id, nombre, grupo, orden').eq('activo', true).order('orden'),
  ])
  const est = (ed ?? []) as Est[]
  const emps = (empd ?? []) as Emp[]
  const cursos = (cd ?? []) as Curso[]

  const porPersona = new Map<string, { nombre: string; puesto: string; filas: Est[] }>()
  for (const e of est) {
    const x = porPersona.get(e.empleado_id) ?? { nombre: e.nombre, puesto: e.puesto, filas: [] }
    x.filas.push(e)
    porPersona.set(e.empleado_id, x)
  }
  const personas = [...porPersona.entries()].map(([id, x]) => {
    const ok = x.filas.filter((f) => f.ultima).length
    return { id, ...x, ok, total: x.filas.length, p: pct(ok, x.filas.length) }
  })
  personas.sort((a, b) => a.p - b.p || a.nombre.localeCompare(b.nombre))

  const totalReq = est.length
  const totalOk = est.filter((e) => e.ultima).length
  const completos = personas.filter((p) => p.p === 100).length
  const sinMatriz = emps.filter((e) => !porPersona.has(e.id))
  const puestosSin = [...new Set(sinMatriz.map((e) => e.puesto))]

  const porCurso = cursos
    .map((c) => {
      const f = est.filter((e) => e.curso_id === c.id)
      const ok = f.filter((e) => e.ultima).length
      return { ...c, req: f.length, ok, p: pct(ok, f.length) }
    })
    .filter((c) => c.req > 0)

  const tab = (v: string, label: string) => (
    <Link href={RUTA + '?vista=' + v} className={'rounded-md px-3 py-1.5 text-[12px] ' + (vista === v ? 'border border-by-accent bg-white text-by-accent' : 'bg-white text-by-gray-light')}>
      {label}
    </Link>
  )

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo={RUTA}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[14px] font-medium text-by-gray-dark">FRH-01 Matriz de formación</p>
          <p className="text-[12px] text-by-gray-light">Versión 01 · 01/JUL/25. Cursos requeridos por puesto y fecha en que cada persona los tomó (personal en alta).</p>
        </div>

        {sp.ok && <div className="rounded-lg border border-[#3fae7a]/40 bg-[#e6f0ea] px-4 py-2.5 text-[12.5px] text-[#2f7a54]">{sp.ok}</div>}
        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <KpiCard titulo="Cumplimiento de la matriz" valor={pct(totalOk, totalReq) + '%'} detalle={totalOk + ' de ' + totalReq + ' capacitaciones'} tono="teal" />
          <KpiCard titulo="Personas al 100%" valor={String(completos)} detalle={'de ' + personas.length + ' con matriz'} tono="green" />
          <KpiCard titulo="Con faltantes" valor={String(personas.length - completos)} detalle="por capacitar" tono={personas.length - completos > 0 ? 'amber' : 'dark'} />
          <KpiCard titulo="Sin matriz" valor={String(sinMatriz.length)} detalle={puestosSin.join(', ') || 'ninguno'} tono={sinMatriz.length > 0 ? 'violet' : 'dark'} />
        </div>

        <div className="flex flex-wrap gap-2">
          {tab('personas', 'Por persona')}
          {tab('cursos', 'Por curso')}
        </div>

        {gestor && (
          <details className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
            <summary className="cursor-pointer text-[13px] font-semibold text-[#142e2b]">+ Registrar capacitación</summary>
            <form action={registrarFormacion} className="mt-3 grid gap-2 md:grid-cols-4">
              <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                Persona
                <select name="empleado_id" required defaultValue="" className={INPUT}>
                  <option value="" disabled>
                    Selecciona
                  </option>
                  {emps.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.nombre} ({e.puesto})
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                Curso
                <select name="curso_id" required defaultValue="" className={INPUT}>
                  <option value="" disabled>
                    Selecciona
                  </option>
                  {cursos.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                Fecha
                <input type="date" name="fecha" required defaultValue={hoy} className={INPUT} />
              </label>
              <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
                Instructor
                <input name="instructor" className={INPUT} />
              </label>
              <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light md:col-span-3">
                Observaciones
                <input name="observaciones" className={INPUT} />
              </label>
              <div className="self-end">
                <button type="submit" className="rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-5 py-2 text-[13px] font-medium text-white shadow-sm">
                  Guardar
                </button>
              </div>
            </form>
          </details>
        )}

        {vista === 'personas' && (
          <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left">Persona</th>
                  <th className="px-3 py-2 text-left">Puesto</th>
                  <th className="px-3 py-2 text-left">Cumplidos</th>
                  <th className="px-3 py-2 text-left">Avance</th>
                  <th className="px-3 py-2 text-left">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {personas.map((p) => (
                  <tr key={p.id} className="border-t border-black/5 align-top">
                    <td className="px-3 py-2 font-medium text-by-gray-dark">{p.nombre}</td>
                    <td className="px-3 py-2 text-by-gray-light">{p.puesto}</td>
                    <td className="px-3 py-2">
                      {p.ok} / {p.total}
                    </td>
                    <td className="px-3 py-2">
                      <Barra valor={p.p} />
                    </td>
                    <td className="px-3 py-2">
                      <details>
                        <summary className="cursor-pointer text-by-accent">Ver cursos</summary>
                        <ul className="mt-2 flex flex-col gap-0.5 text-[12px]">
                          {p.filas.map((f) => (
                            <li key={f.curso_id} className={f.ultima ? 'text-[#2f7a54]' : 'text-red-600'}>
                              {f.ultima ? '✓ ' + f.ultima : '✗ Pendiente'} · {f.curso}
                            </li>
                          ))}
                        </ul>
                      </details>
                    </td>
                  </tr>
                ))}
                {personas.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center text-by-gray-light">
                      Sin datos.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {vista === 'cursos' && (
          <div className="overflow-x-auto rounded-xl border border-black/5 bg-white shadow-sm">
            <table className="w-full text-[12.5px]">
              <thead>
                <tr>
                  <th className="px-3 py-2 text-left">Grupo</th>
                  <th className="px-3 py-2 text-left">Curso</th>
                  <th className="px-3 py-2 text-left">Han cumplido</th>
                  <th className="px-3 py-2 text-left">Avance</th>
                </tr>
              </thead>
              <tbody>
                {porCurso.map((c) => (
                  <tr key={c.id} className="border-t border-black/5">
                    <td className="px-3 py-2 text-by-gray-light">{c.grupo}</td>
                    <td className="px-3 py-2 text-by-gray-dark">{c.nombre}</td>
                    <td className="px-3 py-2">
                      {c.ok} / {c.req}
                    </td>
                    <td className="px-3 py-2">
                      <Barra valor={c.p} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  )
}
