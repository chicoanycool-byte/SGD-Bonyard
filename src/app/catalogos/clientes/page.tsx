import AppShell from '@/components/AppShell'
import KpiCard from '@/components/ui/KpiCard'
import { requerirUsuario } from '@/lib/auth'
import { createClient } from '@/lib/supabase/server'
import { agregarCliente, agregarProyecto, eliminarCliente, eliminarProyecto, importarCatalogo } from './actions'

const RUTA = '/catalogos/clientes'
const INPUT = 'rounded-md border border-black/10 bg-white px-2 py-1.5 text-[12.5px] text-by-gray-dark'

type Proy = { id: string; cliente_id: string; nombre: string }
type Cli = { id: string; nombre: string }

export default async function ClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>
}) {
  const quien = await requerirUsuario()
  const sp = await searchParams
  const edita = quien.rol === 'coordinador_sgi'
  const supabase = await createClient()

  const { data: cd } = await supabase.from('sgd_clientes').select('id, nombre').order('nombre')
  const { data: pd } = await supabase.from('sgd_proyectos').select('id, cliente_id, nombre').order('nombre')
  const clientes = (cd ?? []) as Cli[]
  const proyectos = (pd ?? []) as Proy[]

  return (
    <AppShell nombre={quien.nombre} rol={quien.rol} usuarioId={quien.id} activo={RUTA}>
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[14px] font-medium text-by-gray-dark">Clientes y proyectos</p>
          <p className="text-[12px] text-by-gray-light">
            Catálogo único del SGD. De aquí se alimentan los formatos, como la FSG-65 Bitácora de inspección en recibo y embarque. Al elegir un cliente solo se ofrecen sus proyectos.
          </p>
        </div>

        {sp.ok && <div className="rounded-lg border border-[#3fae7a]/40 bg-[#e6f0ea] px-4 py-2.5 text-[12.5px] text-[#2f7a54]">{sp.ok}</div>}
        {sp.error && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-[12.5px] text-red-600">{sp.error}</div>}

        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <KpiCard titulo="Clientes" valor={String(clientes.length)} tono="teal" />
          <KpiCard titulo="Proyectos" valor={String(proyectos.length)} tono="green" />
          <KpiCard titulo="Clientes con proyectos" valor={String(new Set(proyectos.map((p) => p.cliente_id)).size)} tono="violet" />
        </div>

        {edita && (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#2296ad]/30 bg-gradient-to-b from-[#2296ad]/10 to-white p-4 shadow-sm">
              <p className="text-[13px] font-semibold text-[#142e2b]">Subir clientes y proyectos</p>
              <p className="mt-1 text-[11.5px] text-by-gray-light">
                Pega desde Excel dos columnas: <b>Cliente</b> y <b>Proyecto</b> (una fila por proyecto; el proyecto puede ir vacío). También puedes subir un archivo CSV o TXT. Lo que ya existe no se duplica.
              </p>
              <form action={importarCatalogo} className="mt-3 flex flex-col gap-2">
                <textarea name="texto" rows={6} placeholder={'Cliente\tProyecto\nCliente A\tProyecto 1\nCliente A\tProyecto 2\nCliente B'} className={INPUT + ' font-mono'} />
                <input type="file" name="archivo" accept=".csv,.txt,.tsv" className="text-[12px] text-by-gray-light" />
                <div>
                  <button type="submit" className="rounded-md bg-gradient-to-r from-[#2296ad] to-[#3fae7a] px-4 py-2 text-[13px] font-medium text-white shadow-sm">
                    Cargar al catálogo
                  </button>
                </div>
              </form>
            </div>

            <div className="rounded-xl border border-[#6d5bd0]/30 bg-gradient-to-b from-[#6d5bd0]/10 to-white p-4 shadow-sm">
              <p className="text-[13px] font-semibold text-[#142e2b]">Agregar un cliente</p>
              <form action={agregarCliente} className="mt-3 flex gap-2">
                <input name="nombre" required placeholder="Nombre del cliente" className={INPUT + ' flex-1'} />
                <button type="submit" className="rounded-md bg-by-accent px-4 py-1.5 text-[12.5px] text-white">
                  Agregar
                </button>
              </form>
              <p className="mt-3 text-[11.5px] text-by-gray-light">
                Quitar un cliente borra también sus proyectos del catálogo. Los registros que ya se capturaron en los formatos conservan el nombre y no se pierden.
              </p>
            </div>
          </div>
        )}

        {clientes.length === 0 && (
          <div className="rounded-xl border border-black/5 bg-white p-5 text-[12.5px] text-by-gray-light">Todavía no hay clientes. Sube tu lista o agrega el primero.</div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {clientes.map((c) => {
            const lista = proyectos.filter((p) => p.cliente_id === c.id)
            return (
              <div key={c.id} className="rounded-xl border border-black/5 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[13.5px] font-semibold text-[#142e2b]">{c.nombre}</p>
                  {edita && (
                    <form action={eliminarCliente}>
                      <input type="hidden" name="id" value={c.id} />
                      <button type="submit" className="rounded-md border border-red-200 px-2 py-1 text-[11px] text-red-600">
                        Quitar cliente
                      </button>
                    </form>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {lista.length === 0 && <span className="text-[11.5px] text-by-gray-light">Sin proyectos</span>}
                  {lista.map((p) => (
                    <span key={p.id} className="flex items-center gap-1 rounded-full bg-[#e3f3f7] px-2.5 py-0.5 text-[11.5px] text-[#1a6f82]">
                      {p.nombre}
                      {edita && (
                        <form action={eliminarProyecto} className="inline">
                          <input type="hidden" name="id" value={p.id} />
                          <button type="submit" title="Quitar proyecto" className="text-[#1a6f82]/70 hover:text-red-600">
                            ×
                          </button>
                        </form>
                      )}
                    </span>
                  ))}
                </div>
                {edita && (
                  <form action={agregarProyecto} className="mt-3 flex gap-2">
                    <input type="hidden" name="cliente_id" value={c.id} />
                    <input name="nombre" required placeholder="Nuevo proyecto" className={INPUT + ' flex-1'} />
                    <button type="submit" className="rounded-md border border-by-accent px-3 py-1.5 text-[12px] text-by-accent">
                      + Proyecto
                    </button>
                  </form>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </AppShell>
  )
}
