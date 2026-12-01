'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import HojaExcel, { type Columna, type Fila } from '@/components/HojaExcel'
import { CATEGORIA_LABEL } from '@/lib/criteriosProveedores'
import { enviarRecordatoriosEvaluacion, guardarProveedorCampo } from './actions'

type Proveedor = {
  id: string
  nombre: string
  categoria: string
  producto_servicio: string | null
  periodicidad: string
  correo: string | null
  ultima_clasificacion: string | null
  ultima_calificacion: number | null
}

export default function ProveedoresTabla({ proveedores, esCoordinador }: { proveedores: Proveedor[]; esCoordinador: boolean }) {
  const [pending, startTransition] = useTransition()
  const router = useRouter()

  const columnas: Columna[] = [
    { key: 'nombre', label: 'PROVEEDOR', ancho: 260, fija: true },
    { key: 'categoria', label: 'CATEGORÍA', ancho: 130, tipo: 'select', opciones: Object.values(CATEGORIA_LABEL) },
    { key: 'producto', label: 'PRODUCTO / SERVICIO', ancho: 240 },
    { key: 'periodicidad', label: 'PERIODICIDAD', ancho: 110, tipo: 'select', opciones: ['bimestral', 'trimestral', 'semestral', 'anual'] },
    { key: 'correo', label: 'CORREO', ancho: 220 },
    { key: 'clase', label: 'ÚLTIMA CLASIFICACIÓN', ancho: 140, soloLectura: true, alinear: 'center' },
    { key: 'ficha', label: 'EVALUACIONES', ancho: 110, soloLectura: true, alinear: 'center' },
  ]
  const filas: Fila[] = proveedores.map((p) => ({
    id: p.id,
    _estilo: p.ultima_clasificacion === 'tipo_b' ? 'bg-red-50' : '',
    nombre: p.nombre,
    categoria: CATEGORIA_LABEL[p.categoria] ?? p.categoria,
    producto: p.producto_servicio ?? '',
    periodicidad: p.periodicidad,
    correo: p.correo ?? '',
    clase: p.ultima_clasificacion ? `${p.ultima_clasificacion === 'tipo_a' ? 'TIPO A' : 'TIPO B'} (${Math.round((p.ultima_calificacion ?? 0) * 100)}%)` : 'Sin evaluar',
    ficha: '',
  }))

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="text-[12px] text-gray-500">Edita cualquier celda como en Excel. Para evaluar, usa la <Link href="/proveedores/evaluaciones" className="text-[#217346] underline">hoja FCO-05</Link>.</p>
        {esCoordinador && (
          <button
            disabled={pending}
            onClick={() => startTransition(async () => { const n = await enviarRecordatoriosEvaluacion(); alert(`Se enviaron ${n} recordatorio(s) de evaluación pendiente.`) })}
            className="text-[12px] text-by-accent hover:underline disabled:opacity-50"
          >
            Enviar recordatorios de evaluación
          </button>
        )}
      </div>
      <HojaExcel
        columnas={columnas}
        filas={filas}
        puedeEditar={esCoordinador}
        alto={420}
        onGuardar={async (id, k, v) => { await guardarProveedorCampo(id, k === 'producto' ? 'producto_servicio' : k, v); router.refresh() }}
      />
    </div>
  )
}
