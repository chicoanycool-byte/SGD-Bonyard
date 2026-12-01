'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import HojaExcel, { type Columna, type Fila } from '@/components/HojaExcel'
import {
  agregarHallazgo, agregarVerificacion, eliminarHallazgo, eliminarVerificacion,
  guardarHallazgo, guardarVerifCelda, guardarVerifEncabezado,
} from '../hoja-actions'

type Punto = { id: string; numero: number | null; punto: string }
type Registro = { id: string; fecha: string | null; realizado_por: string | null }
type Resp = { registro_id: string; punto_id: string; resultado: string }
type Hallazgo = { id: string; fecha: string | null; descripcion: string | null }

const fechaCorta = (f: string | null) => (f ? f.split('-').reverse().join('/') : 'sin fecha')

export default function VerificacionClient({
  equipo, puntos, registros, respuestas, hallazgos,
}: {
  equipo: { id: string; nombre: string; frecuencia: string }
  puntos: Punto[]
  registros: Registro[]
  respuestas: Resp[]
  hallazgos: Hallazgo[]
}) {
  const router = useRouter()
  const [fechaNueva, setFechaNueva] = useState(new Date().toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' }))
  const [error, setError] = useState('')

  const columnas: Columna[] = useMemo(
    () => [
      { key: 'no', label: 'No.', ancho: 48, fija: true, soloLectura: true, alinear: 'center' },
      { key: 'punto', label: 'PUNTOS DE VERIFICACIÓN', ancho: 330, fija: true, soloLectura: true },
      ...registros.map((r, i): Columna => ({ key: 'r_' + r.id, label: 'Verif. ' + (i + 1), ancho: 104, tipo: 'cc' })),
    ],
    [registros],
  )

  const filas: Fila[] = useMemo(() => {
    const mapa = new Map(respuestas.map((x) => [x.registro_id + '|' + x.punto_id, x.resultado]))
    const fecha: Fila = { id: '__fecha', no: '', punto: 'FECHA', _tipo: 'fecha', _estilo: 'font-semibold' }
    const por: Fila = { id: '__por', no: '', punto: 'REALIZADO POR', _tipo: 'texto', _estilo: 'font-semibold' }
    const cumple: Fila = { id: '__cumple', no: '', punto: 'CUMPLIMIENTO', _lectura: true, _tipo: 'texto', _estilo: 'font-semibold bg-[#f3f3f3]' }
    for (const r of registros) {
      fecha['r_' + r.id] = r.fecha ?? ''
      por['r_' + r.id] = r.realizado_por ?? ''
      const marcados = puntos.filter((p) => mapa.get(r.id + '|' + p.id))
      const ok = puntos.filter((p) => mapa.get(r.id + '|' + p.id) === 'C').length
      cumple['r_' + r.id] = marcados.length ? Math.round((ok / puntos.length) * 100) + '%' : ''
    }
    const cuerpo = puntos.map((p): Fila => {
      const f: Fila = { id: p.id, no: String(p.numero ?? ''), punto: p.punto }
      for (const r of registros) f['r_' + r.id] = mapa.get(r.id + '|' + p.id) ?? ''
      return f
    })
    return [fecha, por, ...cuerpo, cumple]
  }, [registros, respuestas, puntos])

  async function guardar(filaId: string, key: string, valor: string) {
    const registroId = key.replace(/^r_/, '')
    if (filaId === '__fecha') await guardarVerifEncabezado(registroId, 'fecha', valor)
    else if (filaId === '__por') await guardarVerifEncabezado(registroId, 'realizado_por', valor)
    else await guardarVerifCelda(registroId, filaId, valor)
    router.refresh()
  }

  const filasHallazgos: Fila[] = hallazgos.map((h) => ({ id: h.id, fecha: h.fecha ?? '', descripcion: h.descripcion ?? '' }))
  const columnasHallazgos: Columna[] = [
    { key: 'fecha', label: 'FECHA', ancho: 130, tipo: 'fecha' },
    { key: 'descripcion', label: 'DESCRIPCIÓN DEL HALLAZGO O ACCIÓN', ancho: 640 },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-black/5 bg-white p-2.5 text-[12px]">
        <span className="font-medium text-[#142e2b]">{equipo.nombre}</span>
        <span className="rounded-full bg-[#2296ad]/10 px-2 py-0.5 text-[#2296ad]">Frecuencia: {equipo.frecuencia}</span>
        <span className="ml-auto text-gray-500">Nueva verificación:</span>
        <input type="date" value={fechaNueva} onChange={(e) => setFechaNueva(e.target.value)} className="h-8 rounded border border-black/10 px-2 text-[12px]" />
        <button
          onClick={async () => {
            try { setError(''); await agregarVerificacion(equipo.id, fechaNueva); router.refresh() } catch (e) { setError(e instanceof Error ? e.message : 'Error') }
          }}
          className="h-8 rounded bg-[#2296ad] px-3 font-medium text-white"
        >
          + Agregar columna
        </button>
        {error && <span className="text-red-600">{error}</span>}
      </div>

      {registros.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11.5px] text-gray-600">
          Columnas:
          {registros.map((r, i) => (
            <span key={r.id} className="inline-flex items-center gap-1 rounded border border-black/10 bg-white px-2 py-0.5">
              Verif. {i + 1} · {fechaCorta(r.fecha)}
              <button
                title="Eliminar esta verificación"
                onClick={async () => { if (window.confirm('¿Eliminar la verificación del ' + fechaCorta(r.fecha) + ' con todas sus marcas?')) { await eliminarVerificacion(r.id); router.refresh() } }}
                className="text-red-500 hover:text-red-700"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}

      <HojaExcel columnas={columnas} filas={filas} puedeEditar onGuardar={guardar} alto={620} filtros={false} />

      <div>
        <p className="mb-1.5 text-[12.5px] font-semibold text-[#142e2b]">Hallazgos y acciones</p>
        <HojaExcel
          columnas={columnasHallazgos}
          filas={filasHallazgos}
          puedeEditar
          textoAgregar="+ Nuevo hallazgo"
          alto={300}
          filtros={false}
          onGuardar={async (id, k, v) => { await guardarHallazgo(id, k, v) }}
          onAgregar={async () => { await agregarHallazgo(equipo.id); router.refresh() }}
          onEliminar={async (id) => { await eliminarHallazgo(id); router.refresh() }}
        />
      </div>
    </div>
  )
}
