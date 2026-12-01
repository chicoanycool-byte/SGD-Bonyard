import { redirect } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import BitacoraClient from './BitacoraClient'

const PUESTOS = ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento']

export default async function BitacoraMantenimientoPage() {
  const quien = await requerirUsuario()
  if (!PUESTOS.includes(quien.puesto ?? '')) redirect('/inicio')
  const supabase = await createClient()
  const { data } = await supabase.from('mantenimiento_bitacora').select('id, fecha, equipo, descripcion, tipo, proveedor, libera, observaciones').order('fecha', { ascending: false }).order('creado_en', { ascending: false })

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo="/mantenimiento/bitacora">
      <div className="flex flex-col gap-3">
        <div>
          <h1 className="text-[17px] font-semibold text-[#142e2b]">FMT-02 Bitácora de mantenimiento</h1>
          <p className="text-[12px] text-gray-500">Se captura como en Excel: selecciona una celda y escribe, o pega filas completas desde tu hoja de cálculo. Tipo: P preventivo, C correctivo.</p>
        </div>
        <BitacoraClient filas={(data ?? []) as Record<string, string | null>[] as never} />
      </div>
    </AppShell>
  )
}
