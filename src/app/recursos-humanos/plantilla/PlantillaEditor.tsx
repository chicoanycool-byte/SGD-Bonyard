'use client'

import { useState, useTransition } from 'react'
import { guardarEmpleado, guardarPuestoAutorizado } from './actions'

export type Empleado = {
  id: string
  nombre: string
  puesto: string | null
  empresa: string | null
  fecha_alta: string | null
  fecha_baja: string | null
  estatus: string
  escolaridad: string | null
  observaciones: string | null
}

export type PuestoFila = {
  puesto: string
  autorizado: number
  real: number
  diferencia: number
  estatus_puesto: string
}

const EMPRESAS = ['BONYARD', 'ONCE CONSULTORES', 'ESGARI']
const ESCOLARIDADES = ['Primaria', 'Secundaria', 'Bachillerato', 'Técnico', 'Licenciatura', 'Ingeniería', 'Posgrado']

const fecha = (d: string | null) =>
  d ? new Date(d + 'T00:00:00').toLocaleDateString('es-MX', { dateStyle: 'medium' }) : '—'

const VACIO: Empleado = {
  id: '',
  nombre: '',
  puesto: '',
  empresa: 'BONYARD',
  fecha_alta: '',
  fecha_baja: '',
  estatus: 'Alta',
  escolaridad: '',
  observaciones: null,
}

export default function PlantillaEditor({
  puede,
  empleados,
  puestos,
}: {
  puede: boolean
  empleados: Empleado[]
  puestos: PuestoFila[]
}) {
  const [filtro, setFiltro] = useState<'alta' | 'baja' | 'todos'>('alta')
  const [editando, setEditando] = useState<Empleado | null>(null)
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [pendiente, startTransition] = useTransition()

  const lista = empleados.filter((e) => filtro === 'todos' || e.estatus === (filtro === 'baja' ? 'Baja' : 'Alta'))

  function guardar(accion: (fd: FormData) => Promise<void>, fd: FormData, alTerminar?: () => void) {
    setError('')
    setAviso('')
    startTransition(async () => {
      try {
        await accion(fd)
        setAviso('Guardado. Los indicadores se actualizaron solos.')
        alTerminar?.()
      } catch (e) {
        setError(e instanceof Error ? e.message : 'No se pudo guardar.')
      }
    })
  }

  const inputCls = 'h-9 w-full rounded-md border border-black/15 bg-white px-2 text-[13px]'

  return (
    <div className="flex flex-col gap-4">
      {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-[12.5px] text-red-600">{error}</div>}
      {aviso && <div className="rounded-lg bg-[#e6f0ea] px-3 py-2 text-[12.5px] text-[#3d6b53]">{aviso}</div>}

      <div className="overflow-x-auto rounded-xl border border-[#2296ad]/30 bg-white shadow-sm">
        <div className="rounded-t-xl bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-3 py-2">
          <p className="text-[13px] font-semibold text-white">Plantilla autorizada vs real por puesto</p>
        </div>
        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide">
              <th className="px-3 py-2">Puesto</th>
              <th className="px-3 py-2 text-right">Autorizado</th>
              <th className="px-3 py-2 text-right">Real</th>
              <th className="px-3 py-2 text-right">Diferencia</th>
              <th className="px-3 py-2">Estatus del puesto</th>
              {puede && <th className="px-3 py-2" />}
            </tr>
          </thead>
          <tbody>
            {puestos.map((p) => (
              <FilaPuesto key={p.puesto} p={p} puede={puede} pendiente={pendiente} guardar={guardar} inputCls={inputCls} />
            ))}
            {puede && (
              <tr className="bg-[#f5f7f7]">
                <td colSpan={6} className="px-3 py-2">
                  <form
                    data-compacto
                    action={(fd) => guardar(guardarPuestoAutorizado, fd)}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <span className="text-[12px] font-medium text-by-gray-dark">Agregar puesto a la plantilla:</span>
                    <input name="puesto" required placeholder="Nombre del puesto" className={inputCls + ' max-w-[240px]'} />
                    <input
                      name="autorizado"
                      type="number"
                      min={0}
                      defaultValue={1}
                      className={inputCls + ' max-w-[90px]'}
                    />
                    <select name="estatus_puesto" className={inputCls + ' max-w-[140px]'}>
                      <option value="Autorizado">Autorizado</option>
                      <option value="Pausado">Pausado</option>
                    </select>
                    <button
                      type="submit"
                      disabled={pendiente}
                      className="rounded-md bg-by-accent px-3 py-1.5 text-[12px] font-medium text-white disabled:opacity-50"
                    >
                      Agregar
                    </button>
                  </form>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="overflow-x-auto rounded-xl border border-[#3fae7a]/30 bg-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-xl bg-gradient-to-r from-[#142e2b] to-[#2d5a52] px-3 py-2">
          <p className="text-[13px] font-semibold text-white">Listado de personal</p>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                ['alta', 'Activos'],
                ['baja', 'Bajas'],
                ['todos', 'Todos'],
              ] as const
            ).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setFiltro(k)}
                className={
                  'rounded-md px-3 py-1 text-[12px] ' +
                  (filtro === k ? 'bg-white font-medium text-[#142e2b]' : 'bg-white/15 text-white')
                }
              >
                {l}
              </button>
            ))}
            {puede && (
              <button
                onClick={() => setEditando({ ...VACIO })}
                className="rounded-md bg-[#3fae7a] px-3 py-1 text-[12px] font-medium text-white"
              >
                + Agregar persona
              </button>
            )}
          </div>
        </div>

        {puede && editando && (
          <form
            key={editando.id || 'nuevo'}
            data-compacto
            action={(fd) => guardar(guardarEmpleado, fd, () => setEditando(null))}
            className="grid grid-cols-1 gap-3 border-b border-black/10 bg-[#f5f7f7] p-4 md:grid-cols-4"
          >
            <input type="hidden" name="id" defaultValue={editando.id} />
            <label className="flex flex-col gap-1 text-[12px] md:col-span-2">
              Nombre completo
              <input name="nombre" required defaultValue={editando.nombre} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Puesto
              <input name="puesto" required list="lista-puestos" defaultValue={editando.puesto ?? ''} className={inputCls} />
              <datalist id="lista-puestos">
                {puestos.map((p) => (
                  <option key={p.puesto} value={p.puesto} />
                ))}
              </datalist>
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Empresa
              <select name="empresa" defaultValue={editando.empresa ?? 'BONYARD'} className={inputCls}>
                {EMPRESAS.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Fecha de alta
              <input type="date" name="fecha_alta" defaultValue={editando.fecha_alta ?? ''} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Fecha de baja (solo si ya salió)
              <input type="date" name="fecha_baja" defaultValue={editando.fecha_baja ?? ''} className={inputCls} />
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Estatus
              <select name="estatus" defaultValue={editando.estatus} className={inputCls}>
                <option value="Alta">Alta (activo)</option>
                <option value="Baja">Baja</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 text-[12px]">
              Escolaridad
              <select name="escolaridad" defaultValue={editando.escolaridad ?? ''} className={inputCls}>
                <option value="">—</option>
                {ESCOLARIDADES.map((e) => (
                  <option key={e} value={e}>
                    {e}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-2 md:col-span-4">
              <button
                type="submit"
                disabled={pendiente}
                className="rounded-md bg-by-accent px-4 py-2 text-[12.5px] font-medium text-white disabled:opacity-50"
              >
                {pendiente ? 'Guardando…' : 'Guardar'}
              </button>
              <button
                type="button"
                onClick={() => setEditando(null)}
                className="rounded-md border border-black/15 bg-white px-4 py-2 text-[12.5px] text-by-gray-dark"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        <table className="w-full text-[12.5px]">
          <thead>
            <tr className="text-left text-[11px] uppercase tracking-wide">
              <th className="px-3 py-2">Nombre</th>
              <th className="px-3 py-2">Puesto</th>
              <th className="px-3 py-2">Empresa</th>
              <th className="px-3 py-2">Alta</th>
              <th className="px-3 py-2">Baja</th>
              <th className="px-3 py-2">Estatus</th>
              <th className="px-3 py-2">Escolaridad</th>
              {puede && <th className="px-3 py-2" />}
            </tr>
          </thead>
          <tbody>
            {lista.length === 0 && (
              <tr>
                <td colSpan={8} className="px-3 py-6 text-center text-by-gray-light">
                  Sin registros.
                </td>
              </tr>
            )}
            {lista.map((e) => (
              <tr key={e.id} className={e.estatus === 'Baja' ? 'bg-black/[0.02]' : ''} title={e.observaciones ?? undefined}>
                <td className="px-3 py-2">
                  {e.nombre}
                  {e.observaciones ? <span className="ml-1 text-amber-600">*</span> : null}
                </td>
                <td className="px-3 py-2">{e.puesto ?? '—'}</td>
                <td className="px-3 py-2">{e.empresa ?? '—'}</td>
                <td className="px-3 py-2">{fecha(e.fecha_alta)}</td>
                <td className="px-3 py-2">{fecha(e.fecha_baja)}</td>
                <td className="px-3 py-2">
                  <span
                    className={
                      'rounded-full px-2 py-0.5 text-[11px] font-medium ' +
                      (e.estatus === 'Alta' ? 'bg-[#e6f0ea] text-[#2f7a54]' : 'bg-red-50 text-red-600')
                    }
                  >
                    {e.estatus}
                  </span>
                </td>
                <td className="px-3 py-2">{e.escolaridad ?? '—'}</td>
                {puede && (
                  <td className="px-3 py-2 text-right">
                    <button
                      onClick={() => {
                        setEditando(e)
                        window.scrollTo({ top: 0, behavior: 'smooth' })
                      }}
                      className="text-[12px] text-by-accent hover:underline"
                    >
                      Editar
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="px-3 pb-3 pt-2 text-[11px] text-by-gray-light">
          * Registro con datos incompletos en el listado original (fecha de alta o de baja faltante). Al editarlo y
          guardarlo se limpia la marca.
        </p>
      </div>
    </div>
  )
}

function FilaPuesto({
  p,
  puede,
  pendiente,
  guardar,
  inputCls,
}: {
  p: PuestoFila
  puede: boolean
  pendiente: boolean
  guardar: (accion: (fd: FormData) => Promise<void>, fd: FormData) => void
  inputCls: string
}) {
  const color = p.diferencia < 0 ? 'text-red-600' : p.diferencia > 0 ? 'text-amber-600' : 'text-[#2f7a54]'
  if (!puede) {
    return (
      <tr>
        <td className="px-3 py-2">{p.puesto}</td>
        <td className="px-3 py-2 text-right">{p.autorizado}</td>
        <td className="px-3 py-2 text-right">{p.real}</td>
        <td className={'px-3 py-2 text-right font-medium ' + color}>{p.diferencia > 0 ? '+' + p.diferencia : p.diferencia}</td>
        <td className="px-3 py-2">{p.estatus_puesto}</td>
      </tr>
    )
  }
  return (
    <tr>
      <td className="px-3 py-2">{p.puesto}</td>
      <td className="px-3 py-2 text-right" colSpan={1}>
        <form
          id={'f-' + p.puesto}
          data-compacto
          action={(fd) => guardar(guardarPuestoAutorizado, fd)}
          className="flex justify-end"
        >
          <input type="hidden" name="puesto" value={p.puesto} />
          <input
            name="autorizado"
            type="number"
            min={0}
            defaultValue={p.autorizado}
            className={inputCls + ' max-w-[80px] text-right'}
          />
        </form>
      </td>
      <td className="px-3 py-2 text-right">{p.real}</td>
      <td className={'px-3 py-2 text-right font-medium ' + color}>{p.diferencia > 0 ? '+' + p.diferencia : p.diferencia}</td>
      <td className="px-3 py-2">
        <select
          form={'f-' + p.puesto}
          name="estatus_puesto"
          defaultValue={p.estatus_puesto}
          className={inputCls + ' max-w-[140px]'}
        >
          <option value="Autorizado">Autorizado</option>
          <option value="Pausado">Pausado</option>
        </select>
      </td>
      <td className="px-3 py-2 text-right">
        <button
          type="submit"
          form={'f-' + p.puesto}
          disabled={pendiente}
          className="text-[12px] text-by-accent hover:underline disabled:opacity-50"
        >
          Guardar
        </button>
      </td>
    </tr>
  )
}
