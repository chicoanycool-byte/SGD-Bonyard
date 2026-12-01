import Link from 'next/link'
import { redirect } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { CATEGORIA_LABEL, criteriosDe } from '@/lib/criteriosProveedores'
import EvaluacionesHoja from './EvaluacionesHoja'
import DashboardFCO05, { type Prov, type Ev } from './DashboardFCO05'

export default async function EvaluacionesPage({ searchParams }: { searchParams: Promise<{ cat?: string }> }) {
  const quien = await requerirUsuario()
  if (quien.rol !== 'coordinador_sgi') redirect('/inicio')
  const sp = await searchParams
  const supabase = await createClient()

  const [{ data: provsData }, { data: evsData }] = await Promise.all([
    supabase.from('proveedores').select('id, nombre, categoria, periodicidad').eq('estatus', 'activo').order('nombre'),
    supabase
      .from('evaluaciones_proveedor')
      .select('id, proveedor_id, fecha_evaluacion, es_na, criterio_1, criterio_2, criterio_3, criterio_4, criterio_5, criterio_6, puntaje_ponderado, calificacion_pct, clasificacion, observaciones')
      .order('fecha_evaluacion'),
  ])
  const provs = (provsData ?? []) as unknown as Prov[]
  const idsActivos = new Set(provs.map((p) => p.id))
  const evs = ((evsData ?? []) as unknown as Ev[]).filter((e) => idsActivos.has(e.proveedor_id))

  const categorias = Object.keys(CATEGORIA_LABEL).filter((c) => provs.some((p) => p.categoria === c))
  const cat = categorias.includes(sp.cat ?? '') ? (sp.cat as string) : categorias[0]
  const criterios = criteriosDe(cat)
  const provCat = provs.filter((p) => p.categoria === cat)
  const porId = new Map(provs.map((p) => [p.id, p]))

  const filas = evs
    .filter((e) => porId.get(e.proveedor_id)?.categoria === cat)
    .sort((a, b) => (porId.get(a.proveedor_id)!.nombre + a.fecha_evaluacion).localeCompare(porId.get(b.proveedor_id)!.nombre + b.fecha_evaluacion))
    .map((e) => {
      const p = porId.get(e.proveedor_id)!
      const c = [e.criterio_1, e.criterio_2, e.criterio_3, e.criterio_4, e.criterio_5, e.criterio_6]
      const clase = e.es_na ? 'N/A' : e.clasificacion === 'tipo_a' ? 'TIPO A' : e.clasificacion === 'tipo_b' ? 'TIPO B' : ''
      return {
        id: e.id,
        _estilo: clase === 'TIPO B' ? 'bg-red-50' : '',
        proveedor: p.nombre,
        periodicidad: p.periodicidad,
        fecha: e.fecha_evaluacion,
        c1: c[0] ?? '', c2: c[1] ?? '', c3: c[2] ?? '', c4: c[3] ?? '', c5: c[4] ?? '', c6: c[5] ?? '',
        na: e.es_na ? 'N/A' : '',
        puntaje: e.puntaje_ponderado === null ? '' : Number(e.puntaje_ponderado).toFixed(1),
        clase,
        observaciones: e.observaciones ?? '',
      }
    })

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/proveedores/evaluaciones">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-[17px] font-semibold text-[#142e2b]">FCO-05 Evaluación continua de proveedores críticos</h1>
          <p className="text-[12px] text-gray-500">Arriba el resumen, abajo la hoja de captura. Elige la categoría, selecciona una celda y escribe la calificación de 0 a 10; el puntaje y el Tipo A / B se calculan solos. También puedes pegar filas desde Excel.</p>
        </div>

        <DashboardFCO05 provs={provs} evs={evs} anio={new Date().getFullYear()} />

        <div className="flex flex-wrap gap-1.5">
          {categorias.map((c) => (
            <Link key={c} href={'/proveedores/evaluaciones?cat=' + c} className={'rounded-md border px-3 py-1.5 text-[12px] ' + (c === cat ? 'border-[#217346] bg-white font-semibold text-[#217346]' : 'border-black/10 bg-white text-gray-600')}>
              {CATEGORIA_LABEL[c]}
            </Link>
          ))}
        </div>
        <p className="text-[11.5px] text-gray-500">
          Ponderación: {criterios.map((c, i) => `C${i + 1} ${Math.round(c.peso * 100)}%`).join(' · ')}. Proveedores de esta categoría: {provCat.map((p) => p.nombre).join(', ') || '—'}.
        </p>
        <EvaluacionesHoja key={cat} categoria={cat} criterios={criterios} proveedores={provCat.map((p) => p.nombre)} filas={filas as never} />
      </div>
    </AppShell>
  )
}
