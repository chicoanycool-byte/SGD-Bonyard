'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import HojaExcel, { type Columna, type Fila } from '@/components/HojaExcel'
import { agregarItemPrograma, eliminarItemPrograma, fijarEstadoMes, guardarItemPrograma } from '../hoja-actions'

type Item = { id: string; numero: number | null; nombre: string; criticidad: string | null; frecuencia: string | null; descripcion: string | null; documento_registro: string | null }
type Mes = { item_id: string; mes: number; programado: boolean; realizado: boolean }

const MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC']

const COLUMNAS: Columna[] = [
  { key: 'numero', label: 'No.', ancho: 52, fija: true, tipo: 'numero', alinear: 'center' },
  { key: 'nombre', label: 'EQUIPO / INSTALACIÓN', ancho: 260, fija: true },
  { key: 'criticidad', label: 'CRITICIDAD', ancho: 100, tipo: 'select', opciones: ['NA', 'CRITICO'] },
  { key: 'frecuencia', label: 'FRECUENCIA', ancho: 110 },
  { key: 'descripcion', label: 'DESCRIPCIÓN', ancho: 240 },
  { key: 'documento_registro', label: 'REGISTRO', ancho: 110 },
  ...MESES.map((m, i): Columna => ({ key: 'm' + (i + 1), label: m, ancho: 56, tipo: 'pr' })),
]

export default function ProgramaClient({ nave, anio, catalogo, mensual }: { nave: string; anio: number; catalogo: Item[]; mensual: Mes[] }) {
  const router = useRouter()

  const filas: Fila[] = useMemo(() => {
    const porItem = new Map<string, Map<number, Mes>>()
    for (const m of mensual) {
      if (!porItem.has(m.item_id)) porItem.set(m.item_id, new Map())
      porItem.get(m.item_id)!.set(m.mes, m)
    }
    const datos = catalogo.map((c): Fila => {
      const f: Fila = { id: c.id, numero: c.numero == null ? '' : String(c.numero), nombre: c.nombre, criticidad: c.criticidad ?? 'NA', frecuencia: c.frecuencia ?? '', descripcion: c.descripcion ?? '', documento_registro: c.documento_registro ?? '' }
      for (let mes = 1; mes <= 12; mes++) {
        const x = porItem.get(c.id)?.get(mes)
        f['m' + mes] = x?.realizado ? 'R' : x?.programado ? 'P' : ''
      }
      return f
    })
    // Fila de cumplimiento por mes (solo lectura)
    const total: Fila = { id: '__total', numero: '', nombre: 'CUMPLIMIENTO DEL MES', criticidad: '', frecuencia: '', descripcion: '', documento_registro: '', _lectura: true, _tipo: 'texto', _estilo: 'font-semibold bg-[#f3f3f3]' }
    for (let mes = 1; mes <= 12; mes++) {
      const prog = datos.filter((d) => d['m' + mes] === 'P' || d['m' + mes] === 'R').length
      const real = datos.filter((d) => d['m' + mes] === 'R').length
      total['m' + mes] = prog ? Math.round((real / prog) * 100) + '%' : ''
    }
    return [...datos, total]
  }, [catalogo, mensual])

  return (
    <HojaExcel
      columnas={COLUMNAS}
      filas={filas}
      puedeEditar
      textoAgregar="+ Nuevo equipo"
      onGuardar={async (id, key, valor) => {
        if (id === '__total') return
        if (/^m\d+$/.test(key)) await fijarEstadoMes(id, anio, Number(key.slice(1)), valor)
        else await guardarItemPrograma(id, key, valor)
        router.refresh()
      }}
      onAgregar={async () => { await agregarItemPrograma(nave); router.refresh() }}
      onEliminar={async (id) => { if (id !== '__total') { await eliminarItemPrograma(id); router.refresh() } }}
    />
  )
}
