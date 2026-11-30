'use client'

import { useState } from 'react'

type Cli = { id: string; nombre: string }
type Proy = { id: string; cliente_id: string; nombre: string }

const INPUT = 'rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark'

// Cliente y Proyecto del catálogo del SGD: el proyecto solo ofrece los del cliente elegido.
// Si el catálogo está vacío se puede escribir a mano.
export default function ClienteProyecto({ clientes, proyectos }: { clientes: Cli[]; proyectos: Proy[] }) {
  const [clienteId, setClienteId] = useState('')
  const cliente = clientes.find((c) => c.id === clienteId)
  const lista = proyectos.filter((p) => p.cliente_id === clienteId)

  if (clientes.length === 0) {
    return (
      <>
        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
          Cliente
          <input name="cliente" required className={INPUT} />
        </label>
        <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
          Proyecto (opcional)
          <input name="proyecto" className={INPUT} />
        </label>
      </>
    )
  }

  return (
    <>
      <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
        Cliente
        <select required value={clienteId} onChange={(e) => setClienteId(e.target.value)} className={INPUT}>
          <option value="" disabled>
            Selecciona
          </option>
          {clientes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.nombre}
            </option>
          ))}
        </select>
        <input type="hidden" name="cliente" value={cliente?.nombre ?? ''} />
      </label>
      <label className="flex flex-col gap-1 text-[11.5px] text-by-gray-light">
        Proyecto {lista.length === 0 && clienteId ? '(este cliente no tiene)' : ''}
        <select name="proyecto" disabled={lista.length === 0} defaultValue="" className={INPUT}>
          <option value="">{lista.length === 0 ? '—' : 'Sin proyecto'}</option>
          {lista.map((p) => (
            <option key={p.id} value={p.nombre}>
              {p.nombre}
            </option>
          ))}
        </select>
      </label>
    </>
  )
}
