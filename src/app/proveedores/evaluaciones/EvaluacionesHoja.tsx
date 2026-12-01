'use client'

import { useRouter } from 'next/navigation'
import HojaExcel, { type Columna, type Fila } from '@/components/HojaExcel'
import type { CriterioConfig } from '@/lib/criteriosProveedores'
import { agregarEvaluacionFila, eliminarEvaluacionFila, guardarEvaluacionCelda } from './actions'

export default function EvaluacionesHoja({ categoria, criterios, proveedores, filas }: { categoria: string; criterios: CriterioConfig[]; proveedores: string[]; filas: Fila[] }) {
  const router = useRouter()
  const columnas: Columna[] = [
    { key: 'proveedor', label: 'PROVEEDOR', ancho: 230, tipo: 'select', opciones: proveedores, fija: true },
    { key: 'periodicidad', label: 'PERIODICIDAD', ancho: 100, soloLectura: true },
    { key: 'fecha', label: 'FECHA EVALUACIÓN', ancho: 130, tipo: 'fecha' },
    ...criterios.map((c, i): Columna => ({ key: 'c' + (i + 1), label: `${c.nombre} (${Math.round(c.peso * 100)}%)`, ancho: 120, tipo: 'numero', alinear: 'center' })),
    { key: 'na', label: 'N/A (sin servicio)', ancho: 100, tipo: 'select', opciones: ['N/A'], alinear: 'center' },
    { key: 'puntaje', label: 'PUNTAJE PONDERADO', ancho: 110, soloLectura: true, alinear: 'center' },
    { key: 'clase', label: 'CLASIFICACIÓN', ancho: 110, soloLectura: true, alinear: 'center' },
    { key: 'observaciones', label: 'OBSERVACIONES', ancho: 260 },
  ]
  return (
    <HojaExcel
      columnas={columnas}
      filas={filas}
      puedeEditar
      textoAgregar="+ Nueva evaluación"
      onGuardar={async (id, k, v) => { await guardarEvaluacionCelda(id, k, v); router.refresh() }}
      onAgregar={async () => { await agregarEvaluacionFila(categoria); router.refresh() }}
      onEliminar={async (id) => { await eliminarEvaluacionFila(id); router.refresh() }}
    />
  )
}
