'use client'

import { useRouter } from 'next/navigation'
import HojaExcel, { type Columna, type Fila } from '@/components/HojaExcel'
import { agregarBitacora, eliminarBitacora, guardarBitacora } from '../hoja-actions'

const COLUMNAS: Columna[] = [
  { key: 'fecha', label: 'FECHA DEL MANTENIMIENTO', ancho: 150, tipo: 'fecha' },
  { key: 'equipo', label: 'EQUIPOS / INSTALACIONES', ancho: 220 },
  { key: 'descripcion', label: 'DESCRIPCIÓN DEL MANTENIMIENTO', ancho: 340 },
  { key: 'tipo', label: 'TIPO (P / C)', ancho: 90, tipo: 'select', opciones: ['P', 'C'], alinear: 'center' },
  { key: 'proveedor', label: 'NOMBRE DEL PROVEEDOR', ancho: 200 },
  { key: 'libera', label: 'QUIEN LIBERA', ancho: 180 },
  { key: 'observaciones', label: 'OBSERVACIONES', ancho: 300 },
]

export default function BitacoraClient({ filas }: { filas: Fila[] }) {
  const router = useRouter()
  return (
    <HojaExcel
      columnas={COLUMNAS}
      filas={filas}
      puedeEditar
      textoAgregar="+ Nuevo registro"
      onGuardar={(id, k, v) => guardarBitacora(id, k, v)}
      onAgregar={async () => { await agregarBitacora(); router.refresh() }}
      onEliminar={async (id) => { await eliminarBitacora(id); router.refresh() }}
    />
  )
}
