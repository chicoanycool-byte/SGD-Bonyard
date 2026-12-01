'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type TipoCelda = 'texto' | 'fecha' | 'select' | 'cc' | 'pr' | 'numero'

export type Columna = {
  key: string
  label: string
  ancho?: number
  tipo?: TipoCelda
  opciones?: string[]
  fija?: boolean
  soloLectura?: boolean
  alinear?: 'left' | 'center' | 'right'
}

// Una fila puede cambiar el tipo de sus celdas (_tipo) o ser de solo lectura (_lectura).
export type Fila = { id: string; _tipo?: TipoCelda; _lectura?: boolean; _estilo?: string; [k: string]: unknown }

type Props = {
  columnas: Columna[]
  filas: Fila[]
  puedeEditar: boolean
  onGuardar: (filaId: string, key: string, valor: string) => Promise<void> | void
  onAgregar?: () => Promise<void> | void
  onEliminar?: (filaId: string) => Promise<void> | void
  textoAgregar?: string
  alto?: number
  filtros?: boolean
}

const letra = (n: number) => {
  let s = ''
  let x = n + 1
  while (x > 0) {
    const r = (x - 1) % 26
    s = String.fromCharCode(65 + r) + s
    x = Math.floor((x - 1) / 26)
  }
  return s
}

// Los valores 'C' / 'NC' y 'P' / 'R' se muestran con símbolos, como en una hoja de cálculo con formato condicional.
function mostrar(valor: string, tipo: TipoCelda) {
  if (tipo === 'cc') return valor === 'C' ? '✓' : valor === 'NC' ? '✗' : ''
  if (tipo === 'pr') return valor === 'R' ? '●' : valor === 'P' ? '○' : ''
  if (tipo === 'fecha' && /^\d{4}-\d{2}-\d{2}$/.test(valor)) return valor.split('-').reverse().join('/')
  return valor
}

function colorCelda(valor: string, tipo: TipoCelda) {
  if (tipo === 'cc') return valor === 'C' ? 'bg-emerald-50 text-emerald-700 font-semibold' : valor === 'NC' ? 'bg-red-50 text-red-600 font-semibold' : ''
  if (tipo === 'pr') return valor === 'R' ? 'bg-emerald-50 text-emerald-700' : valor === 'P' ? 'bg-amber-50 text-amber-600' : ''
  return ''
}

const SIGUIENTE: Record<string, string> = { '': 'C', C: 'NC', NC: '' }
const SIGUIENTE_PR: Record<string, string> = { '': 'P', P: 'R', R: '' }

export default function HojaExcel({ columnas, filas, puedeEditar, onGuardar, onAgregar, onEliminar, textoAgregar = '+ Agregar fila', alto = 560, filtros = true }: Props) {
  const [datos, setDatos] = useState<Fila[]>(filas)
  const [activa, setActiva] = useState<{ f: number; c: number } | null>(null)
  const [editando, setEditando] = useState<{ f: number; c: number; valor: string } | null>(null)
  const [orden, setOrden] = useState<{ key: string; asc: boolean } | null>(null)
  const [filtro, setFiltro] = useState<Record<string, string>>({})
  const [verFiltros, setVerFiltros] = useState(false)
  const [estado, setEstado] = useState<'ok' | 'guardando' | 'error'>('ok')
  const [mensaje, setMensaje] = useState('')
  const contenedor = useRef<HTMLDivElement>(null)

  const [filasPrevias, setFilasPrevias] = useState(filas)
  if (filasPrevias !== filas) {
    setFilasPrevias(filas)
    setDatos(filas)
  }

  const visibles = useMemo(() => {
    let r = datos.map((d, i) => ({ d, i }))
    for (const [k, v] of Object.entries(filtro)) {
      if (!v) continue
      const q = v.toLowerCase()
      r = r.filter(({ d }) => String(d[k] ?? '').toLowerCase().includes(q))
    }
    if (orden) {
      const { key, asc } = orden
      r = [...r].sort((a, b) => {
        const x = String(a.d[key] ?? '')
        const y = String(b.d[key] ?? '')
        const n = x.localeCompare(y, 'es', { numeric: true })
        return asc ? n : -n
      })
    }
    return r
  }, [datos, filtro, orden])

  const tipoDe = (fila: Fila, col: Columna): TipoCelda => (col.fija ? col.tipo ?? 'texto' : fila._tipo ?? col.tipo ?? 'texto')
  const editable = (fila: Fila, col: Columna) => puedeEditar && !col.soloLectura && !fila._lectura

  const guardar = useCallback(
    async (filaId: string, key: string, valor: string) => {
      const anterior = datos.find((d) => d.id === filaId)?.[key]
      setDatos((ds) => ds.map((d) => (d.id === filaId ? { ...d, [key]: valor } : d)))
      setEstado('guardando')
      try {
        await onGuardar(filaId, key, valor)
        setEstado('ok')
        setMensaje('')
      } catch (e) {
        setDatos((ds) => ds.map((d) => (d.id === filaId ? { ...d, [key]: anterior } : d)))
        setEstado('error')
        setMensaje(e instanceof Error ? e.message : 'No se pudo guardar.')
      }
    },
    [datos, onGuardar],
  )

  function confirmar(mover: 'abajo' | 'derecha' | 'ninguno') {
    if (!editando) return
    const fila = visibles[editando.f]?.d
    const col = columnas[editando.c]
    if (fila && col && String(fila[col.key] ?? '') !== editando.valor) void guardar(fila.id, col.key, editando.valor)
    const pos = { f: editando.f, c: editando.c }
    setEditando(null)
    if (mover === 'abajo') setActiva({ f: Math.min(pos.f + 1, visibles.length - 1), c: pos.c })
    else if (mover === 'derecha') setActiva({ f: pos.f, c: Math.min(pos.c + 1, columnas.length - 1) })
    else setActiva(pos)
    contenedor.current?.focus()
  }

  function alternarSimbolo(f: number, c: number) {
    const fila = visibles[f]?.d
    const col = columnas[c]
    if (!fila || !col || !editable(fila, col)) return
    const tipo = tipoDe(fila, col)
    const actual = String(fila[col.key] ?? '')
    if (tipo === 'cc') void guardar(fila.id, col.key, SIGUIENTE[actual] ?? '')
    else if (tipo === 'pr') void guardar(fila.id, col.key, SIGUIENTE_PR[actual] ?? '')
  }

  function empezarEdicion(f: number, c: number, inicial?: string) {
    const fila = visibles[f]?.d
    const col = columnas[c]
    if (!fila || !col || !editable(fila, col)) return
    const tipo = tipoDe(fila, col)
    if (tipo === 'cc' || tipo === 'pr') return alternarSimbolo(f, c)
    setEditando({ f, c, valor: inicial ?? String(fila[col.key] ?? '') })
  }

  async function pegar(texto: string) {
    if (!activa || !puedeEditar) return
    const filasTxt = texto.replace(/\r/g, '').split('\n').filter((l, i, a) => l !== '' || i < a.length - 1)
    for (let i = 0; i < filasTxt.length; i++) {
      const celdas = filasTxt[i].split('\t')
      for (let j = 0; j < celdas.length; j++) {
        const fila = visibles[activa.f + i]?.d
        const col = columnas[activa.c + j]
        if (!fila || !col || !editable(fila, col)) continue
        let v = celdas[j].trim()
        const tipo = tipoDe(fila, col)
        if (tipo === 'fecha') {
          const m = v.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{2,4})$/)
          if (m) v = `${m[3].length === 2 ? '20' + m[3] : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
        }
        if (tipo === 'cc') v = /^(c|si|sí|✓|1|cumple)$/i.test(v) ? 'C' : /^(nc|no|✗|0|no cumple)$/i.test(v) ? 'NC' : ''
        if (tipo === 'pr') v = /^(r|real|●)$/i.test(v) ? 'R' : /^(p|prog|○)$/i.test(v) ? 'P' : ''
        await guardar(fila.id, col.key, v)
      }
    }
  }

  function teclado(e: React.KeyboardEvent) {
    if (editando) return
    if (!activa) return
    const { f, c } = activa
    const mover = (nf: number, nc: number) => {
      e.preventDefault()
      setActiva({ f: Math.max(0, Math.min(visibles.length - 1, nf)), c: Math.max(0, Math.min(columnas.length - 1, nc)) })
    }
    if (e.key === 'ArrowDown') return mover(f + 1, c)
    if (e.key === 'ArrowUp') return mover(f - 1, c)
    if (e.key === 'ArrowLeft') return mover(f, c - 1)
    if (e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey)) return mover(f, c + 1)
    if (e.key === 'Tab' && e.shiftKey) return mover(f, c - 1)
    if (e.key === 'Enter' || e.key === 'F2') { e.preventDefault(); return empezarEdicion(f, c) }
    if (e.key === ' ') { e.preventDefault(); return alternarSimbolo(f, c) }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      const fila = visibles[f]?.d
      const col = columnas[c]
      if (fila && col && editable(fila, col)) void guardar(fila.id, col.key, '')
      return
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
      const fila = visibles[f]?.d
      const col = columnas[c]
      if (fila && col) void navigator.clipboard?.writeText(String(fila[col.key] ?? ''))
      return
    }
    if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
      const col = columnas[c]
      const fila = visibles[f]?.d
      if (fila && col && ['texto', 'numero', 'fecha'].includes(tipoDe(fila, col))) {
        e.preventDefault()
        empezarEdicion(f, c, tipoDe(fila, col) === 'fecha' ? undefined : e.key)
      }
    }
  }

  useEffect(() => {
    if (!activa) return
    contenedor.current?.querySelector<HTMLElement>(`[data-celda="${activa.f}-${activa.c}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [activa])

  // Columnas fijas: posición acumulada para "sticky"
  const izquierdas = useMemo(() => {
    const out: number[] = []
    let x = 44
    for (const c of columnas) {
      out.push(x)
      if (c.fija) x += c.ancho ?? 120
    }
    return out
  }, [columnas])

  const celdaBase = 'border border-[#d4d4d4] px-1.5 text-[12px] h-[26px] whitespace-nowrap overflow-hidden text-ellipsis'

  return (
    <div className="rounded-lg border border-[#c6c6c6] bg-white shadow-sm">
      <div className="flex flex-wrap items-center gap-2 border-b border-[#d4d4d4] bg-[#f3f3f3] px-2 py-1.5 text-[12px]">
        {puedeEditar && onAgregar && (
          <button onClick={() => void onAgregar()} className="rounded border border-[#2296ad] bg-white px-2.5 py-1 font-medium text-[#2296ad] hover:bg-[#2296ad]/10">
            {textoAgregar}
          </button>
        )}
        {puedeEditar && onEliminar && activa && visibles[activa.f] && !visibles[activa.f].d._lectura && (
          <button
            onClick={() => {
              const id = visibles[activa.f].d.id
              if (window.confirm('¿Eliminar la fila seleccionada?')) void onEliminar(id)
            }}
            className="rounded border border-red-300 bg-white px-2.5 py-1 text-red-600 hover:bg-red-50"
          >
            Eliminar fila
          </button>
        )}
        {filtros && (
          <button onClick={() => setVerFiltros(!verFiltros)} className={'rounded border px-2.5 py-1 ' + (verFiltros ? 'border-[#2296ad] bg-[#2296ad]/10 text-[#2296ad]' : 'border-[#c6c6c6] bg-white text-gray-600')}>
            Filtros
          </button>
        )}
        <span className="ml-auto text-gray-500">
          {estado === 'guardando' && 'Guardando…'}
          {estado === 'ok' && (puedeEditar ? 'Todo guardado' : 'Solo lectura')}
          {estado === 'error' && <span className="text-red-600">{mensaje}</span>}
        </span>
        <span className="hidden text-gray-400 md:inline">Flechas · Enter edita · Espacio marca · Ctrl+V pega desde Excel</span>
      </div>

      <div ref={contenedor} tabIndex={0} onKeyDown={teclado} onPaste={(e) => { e.preventDefault(); void pegar(e.clipboardData.getData('text')) }} className="overflow-auto outline-none" style={{ maxHeight: alto }}>
        <table className="border-collapse" style={{ tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: 44 }} />
            {columnas.map((c) => (
              <col key={c.key} style={{ width: c.ancho ?? 120 }} />
            ))}
          </colgroup>
          <thead className="sticky top-0 z-20">
            <tr>
              <th className="sticky left-0 z-30 h-[22px] border border-[#c6c6c6] bg-[#e6e6e6]" />
              {columnas.map((c, i) => (
                <th key={c.key} style={c.fija ? { position: 'sticky', left: izquierdas[i], zIndex: 30 } : undefined} className="h-[22px] border border-[#c6c6c6] bg-[#e6e6e6] text-[11px] font-normal text-gray-600">
                  {letra(i)}
                </th>
              ))}
            </tr>
            <tr>
              <th className="sticky left-0 z-30 border border-[#c6c6c6] bg-[#e6e6e6]" />
              {columnas.map((c, i) => (
                <th
                  key={c.key}
                  onClick={() => setOrden(orden?.key === c.key ? { key: c.key, asc: !orden.asc } : { key: c.key, asc: true })}
                  style={c.fija ? { position: 'sticky', left: izquierdas[i], zIndex: 30 } : undefined}
                  className="cursor-pointer select-none border border-[#c6c6c6] bg-[#dbeef2] px-1.5 py-1 text-left text-[11.5px] font-semibold text-[#142e2b]"
                  title="Clic para ordenar"
                >
                  {c.label}
                  {orden?.key === c.key && <span className="ml-1 text-[#2296ad]">{orden.asc ? '▲' : '▼'}</span>}
                </th>
              ))}
            </tr>
            {verFiltros && (
              <tr>
                <th className="sticky left-0 z-30 border border-[#c6c6c6] bg-[#f3f3f3]" />
                {columnas.map((c, i) => (
                  <th key={c.key} style={c.fija ? { position: 'sticky', left: izquierdas[i], zIndex: 30 } : undefined} className="border border-[#c6c6c6] bg-[#f3f3f3] p-0.5">
                    <input
                      value={filtro[c.key] ?? ''}
                      onChange={(e) => setFiltro({ ...filtro, [c.key]: e.target.value })}
                      placeholder="filtrar"
                      className="w-full rounded border border-[#d4d4d4] px-1 text-[11px] font-normal outline-none"
                    />
                  </th>
                ))}
              </tr>
            )}
          </thead>
          <tbody>
            {visibles.map(({ d }, f) => (
              <tr key={d.id} className={d._estilo ?? ''}>
                <td className="sticky left-0 z-10 h-[26px] border border-[#c6c6c6] bg-[#e6e6e6] text-center text-[11px] text-gray-600">{f + 1}</td>
                {columnas.map((c, ci) => {
                  const tipo = tipoDe(d, c)
                  const valor = String(d[c.key] ?? '')
                  const esActiva = activa?.f === f && activa?.c === ci
                  const enEdicion = editando?.f === f && editando?.c === ci
                  const lectura = !editable(d, c)
                  return (
                    <td
                      key={c.key}
                      data-celda={`${f}-${ci}`}
                      onClick={() => { const yaActiva = esActiva; setActiva({ f, c: ci }); contenedor.current?.focus(); if (yaActiva && (tipo === 'cc' || tipo === 'pr')) alternarSimbolo(f, ci) }}
                      onDoubleClick={() => empezarEdicion(f, ci)}
                      style={{ ...(c.fija ? { position: 'sticky', left: izquierdas[ci], zIndex: 10 } : {}), textAlign: c.alinear ?? (tipo === 'cc' || tipo === 'pr' ? 'center' : 'left') }}
                      className={`${celdaBase} ${c.fija ? 'bg-white' : ''} ${lectura && !d._estilo ? 'bg-[#fafafa]' : ''} ${colorCelda(valor, tipo)} ${esActiva ? 'outline outline-2 -outline-offset-1 outline-[#217346]' : ''}`}
                    >
                      {enEdicion ? (
                        tipo === 'select' ? (
                          <select
                            autoFocus
                            value={editando.valor}
                            onChange={(e) => setEditando({ ...editando, valor: e.target.value })}
                            onBlur={() => confirmar('ninguno')}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); confirmar('abajo') } else if (e.key === 'Escape') { setEditando(null); contenedor.current?.focus() } }}
                            className="h-full w-full bg-white text-[12px] outline-none"
                          >
                            <option value="" />
                            {(c.opciones ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                          </select>
                        ) : (
                          <input
                            autoFocus
                            type={tipo === 'fecha' ? 'date' : tipo === 'numero' ? 'number' : 'text'}
                            value={editando.valor}
                            onChange={(e) => setEditando({ ...editando, valor: e.target.value })}
                            onBlur={() => confirmar('ninguno')}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') { e.preventDefault(); confirmar('abajo') }
                              else if (e.key === 'Tab') { e.preventDefault(); confirmar('derecha') }
                              else if (e.key === 'Escape') { setEditando(null); contenedor.current?.focus() }
                            }}
                            className="h-full w-full bg-white text-[12px] outline-none"
                          />
                        )
                      ) : (
                        mostrar(valor, tipo)
                      )}
                    </td>
                  )
                })}
              </tr>
            ))}
            {visibles.length === 0 && (
              <tr>
                <td colSpan={columnas.length + 1} className="border border-[#d4d4d4] p-4 text-center text-[12px] text-gray-400">
                  Sin filas
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
