import Link from 'next/link'
import { redirect } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import ProgramaClient from './ProgramaClient'

const PUESTOS_MANTENIMIENTO = ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento']

export default async function ProgramaMantenimientoPage({ searchParams }: { searchParams: Promise<{ nave?: string; anio?: string }> }) {
  const quien = await requerirUsuario()
  if (!PUESTOS_MANTENIMIENTO.includes(quien.puesto ?? '')) redirect('/inicio')
  const sp = await searchParams
  const supabase = await createClient()
  const anioActual = new Date().getFullYear()
  const anio = Number(sp.anio) >= 2024 && Number(sp.anio) <= 2100 ? Number(sp.anio) : anioActual
  const nave = sp.nave === 'Nave 2' ? 'Nave 2' : 'Nave 1'

  const { data: catalogo } = await supabase.from('mantenimiento_catalogo').select('id, numero, nombre, criticidad, frecuencia, descripcion, documento_registro').eq('tipo', 'mantenimiento').eq('nave', nave).order('orden')
  const ids = (catalogo ?? []).map((c) => c.id)
  const { data: mensual } = ids.length ? await supabase.from('mantenimiento_mensual').select('item_id, mes, programado, realizado').in('item_id', ids).eq('anio', anio) : { data: [] }

  const tab = (n: string) => (
    <Link href={`/mantenimiento/programa?nave=${encodeURIComponent(n)}&anio=${anio}`} className={'rounded-md border px-3 py-1.5 text-[12px] ' + (n === nave ? 'border-[#2296ad] bg-white font-semibold text-[#2296ad]' : 'border-black/10 bg-white text-gray-600')}>
      {n}
    </Link>
  )

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/mantenimiento/programa">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-[17px] font-semibold text-[#142e2b]">FMT-01 Programa de mantenimiento preventivo</h1>
          <p className="text-[12px] text-gray-500">En cada mes: ○ programado, ● realizado. Selecciona la celda y pulsa Espacio (o clic) para cambiar el estado.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {tab('Nave 1')}
          {tab('Nave 2')}
          <span className="mx-1 text-gray-300">|</span>
          <Link href={`/mantenimiento/programa?nave=${encodeURIComponent(nave)}&anio=${anio - 1}`} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12px]">◀</Link>
          <span className="px-1 text-[13px] font-semibold">{anio}</span>
          <Link href={`/mantenimiento/programa?nave=${encodeURIComponent(nave)}&anio=${anio + 1}`} className="rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12px]">▶</Link>
          <a href={`/mantenimiento/programa/exportar/pdf?nave=${encodeURIComponent(nave)}&anio=${anio}`} className="ml-auto rounded-md border border-[#2296ad] bg-white px-3 py-1.5 text-[12px] font-medium text-[#2296ad]">Descargar PDF</a>
        </div>
        <ProgramaClient key={nave + anio} nave={nave} anio={anio} catalogo={catalogo ?? []} mensual={mensual ?? []} />
      </div>
    </AppShell>
  )
}
