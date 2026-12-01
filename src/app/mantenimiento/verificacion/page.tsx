import Link from 'next/link'
import { redirect } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import VerificacionClient from './VerificacionClient'

const PUESTOS = ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento']

export default async function VerificacionMantenimientoPage({ searchParams }: { searchParams: Promise<{ equipo?: string }> }) {
  const quien = await requerirUsuario()
  if (!PUESTOS.includes(quien.puesto ?? '')) redirect('/inicio')
  const sp = await searchParams
  const supabase = await createClient()

  const { data: equipos } = await supabase.from('mantenimiento_verif_equipos').select('id, equipo, frecuencia, orden').order('orden')
  const lista = equipos ?? []
  const actual = lista.find((e) => e.id === sp.equipo) ?? lista[0]

  const [{ data: puntos }, { data: registros }, { data: hallazgos }] = actual
    ? await Promise.all([
        supabase.from('mantenimiento_verif_puntos').select('id, numero, punto').eq('equipo_id', actual.id).order('numero'),
        supabase.from('mantenimiento_verif_registros').select('id, fecha, realizado_por').eq('equipo_id', actual.id).order('fecha').order('creado_en'),
        supabase.from('mantenimiento_verif_hallazgos').select('id, fecha, descripcion').eq('equipo_id', actual.id).order('fecha').order('creado_en'),
      ])
    : [{ data: [] }, { data: [] }, { data: [] }]

  const ids = (registros ?? []).map((r) => r.id)
  const { data: resp } = ids.length ? await supabase.from('mantenimiento_verif_resp').select('registro_id, punto_id, resultado').in('registro_id', ids) : { data: [] }

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/mantenimiento/verificacion">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-[17px] font-semibold text-[#142e2b]">FMT-03 Lista de verificación de mantenimiento preventivo</h1>
          <p className="text-[12px] text-gray-500">Cada columna es una verificación. Selecciona una celda y pulsa Espacio (o haz clic otra vez) para marcar Cumple ✓ y No cumple ✗; también puedes pegar desde Excel.</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {lista.map((e) => (
            <Link key={e.id} href={'/mantenimiento/verificacion?equipo=' + e.id} className={'rounded-md border px-3 py-1.5 text-[12px] ' + (e.id === actual?.id ? 'border-[#2296ad] bg-white font-semibold text-[#2296ad]' : 'border-black/10 bg-white text-gray-600')}>
              {e.equipo}
            </Link>
          ))}
        </div>
        {actual && (
          <VerificacionClient
            key={actual.id}
            equipo={{ id: actual.id, nombre: actual.equipo, frecuencia: actual.frecuencia ?? '' }}
            puntos={puntos ?? []}
            registros={registros ?? []}
            respuestas={resp ?? []}
            hallazgos={hallazgos ?? []}
          />
        )}
      </div>
    </AppShell>
  )
}
