import { AYUDA_PANTALLAS } from '@/lib/ayudaPantallas'
import Link from 'next/link'
import Image from 'next/image'
import { Search } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import BotonesAtrasActualizar from './BotonesAtrasActualizar'
import MenuLateral from './MenuLateral'
import { ROL_LABEL } from '@/lib/permisos'
import FiltrosTablas from './FiltrosTablas'

type SubItem = { href: string; label: string; soloCoordinador?: boolean; soloPuestos?: string[] }
type NavItem =
  | { href: string; label: string; soloCoordinador?: boolean; soloPuestos?: string[]; siempre?: boolean; destacado?: boolean; children?: undefined }
  | { label: string; soloCoordinador?: boolean; soloPuestos?: string[]; children: SubItem[]; href?: undefined }

const NAV: NavItem[] = [
  { href: '/inicio', label: 'Inicio', siempre: true },
  { href: '/politica-calidad', label: 'Política de Calidad e Inocuidad', destacado: true },
  { href: '/reglamento-higiene', label: 'Reglamento de Higiene y Bienestar del Personal', destacado: true },
  {
    label: 'Recursos Humanos',
    children: [
      { href: '/recursos-humanos/descriptivo', label: 'Ver descriptivo' },
      { href: '/recursos-humanos/organigrama', label: 'Organigrama' },
      { href: '/recursos-humanos/plantilla', label: 'Plantilla de personal', soloPuestos: ['Coordinador del SGI', 'Coordinador de RRHH'] },
      { href: '/recursos-humanos/rotacion', label: 'Rotación de personal', soloPuestos: ['Coordinador del SGI', 'Coordinador de RRHH'] },
      { href: '/recursos-humanos/evaluaciones', label: 'Evaluación del desempeño' },
      { href: '/recursos-humanos/formacion', label: 'Matriz de formación (FRH-01)' },
      { href: '/recursos-humanos/cargar', label: 'Cargar documentos', soloCoordinador: true },
    ],
  },
  {
    label: 'Documentos del Sistema de Gestión',
    children: [
      { href: '/documentos', label: 'Ver Procedimientos y Manuales' },
      { href: '/solicitudes', label: 'Solicitud de cambios' },
      { href: '/documentos-alta', label: 'Alta o actualización', soloCoordinador: true },
    ],
  },
  { href: '/gestion-cambios', label: 'Gestión de cambios' },
  {
    label: 'Dirección',
    children: [
      { href: '/direccion/contexto', label: 'Contexto de la organización' },
      { href: '/direccion/objetivos', label: 'Objetivos' },
      { href: '/indicadores', label: 'Indicadores' },
      { href: '/revision-direccion', label: 'Revisión por la Dirección' },
      { href: '/direccion/riesgos', label: 'Riesgos y oportunidades' },
    ],
  },
  {
    label: 'Quejas',
    children: [
      { href: '/quejas', label: 'Ver quejas' },
    ],
  },
  {
    label: 'Acciones Correctivas y Preventivas',
    children: [
      { href: '/ac-ap', label: 'Ver Acciones' },
    ],
  },
  {
    label: 'Recorridos BPAs',
    children: [
      { href: '/recorridos-bpa', label: 'Ver Recorridos' },
    ],
  },
  {
    label: 'Verificación del SGI',
    soloCoordinador: true,
    children: [
      { href: '/verificacion-sgi', label: 'Ver Verificaciones' },
      { href: '/verificacion-sgi/programa', label: 'Programa de verificación' },
    ],
  },
  {
    label: 'Producto y Equipo No Conforme',
    children: [
      { href: '/pnc/capturar', label: 'Capturar PNC' },
      { href: '/pnc/registro', label: 'Ver Registros PNC' },
    ],
  },
  {
    label: 'Compras',
    children: [
      { href: '/proveedores', label: 'Proveedores (alta y evaluaciones)', soloCoordinador: true },
      { href: '/proveedores/evaluaciones', label: 'FCO-05 Evaluación continua (hoja)', soloCoordinador: true },
      { href: '/proveedores/evaluacion-inicial', label: 'Evaluación inicial de proveedor', soloCoordinador: true },
      {
        href: '/proveedores/permisos-trabajo',
        label: 'Permiso de trabajo',
        soloPuestos: ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento'],
      },
    ],
  },
  {
    label: 'Auditorías',
    children: [
      { href: '/auditorias', label: 'Ver Auditorías' },
      { href: '/auditorias/bitacora-inspeccion', label: 'Bitácora de inspección (FSG-65)' },
    ],
  },
  {
    label: 'Catálogos',
    soloCoordinador: true,
    children: [{ href: '/catalogos/clientes', label: 'Clientes y proyectos' }],
  },
  {
    label: 'Plan HACCP',
    children: [
      { href: '/reunion-haccp', label: 'Reunión Equipo HACCP' },
      { href: '/plan-haccp/equipo', label: 'Equipo HACCP' },
      { href: '/plan-haccp/procesos', label: 'Análisis de Procesos' },
      { href: '/plan-haccp/productos', label: 'Análisis de productos' },
      { href: '/plan-haccp/plan', label: 'Plan HACCP' },
      { href: '/plan-haccp/diagramas', label: 'Diagramas de flujo' },
    ],
  },
  {
    label: 'EHS',
    children: [
      { href: '/matriz-legal', label: 'Matriz de Requisitos Legales' },
      { href: '/matriz-legal/plan-accion', label: 'Plan de acción' },
    ],
  },
  {
    label: 'Mantenimiento',
    soloPuestos: ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento'],
    children: [
      { href: '/mantenimiento/programa', label: 'FMT-01 Programa de mantenimiento' },
      { href: '/mantenimiento/bitacora', label: 'FMT-02 Bitácora de mantenimiento' },
      { href: '/mantenimiento/verificacion', label: 'FMT-03 Lista de verificación' },
      { href: '/mantenimiento/limpieza', label: 'FMT-04 Checklist de limpieza' },
    ],
  },
  {
    label: 'Inocuidad Alimentaria',
    children: [
      { href: '/inocuidad-alimentaria/defensa-alimentaria', label: 'Defensa Alimentaria' },
      { href: '/inocuidad-alimentaria/fraude-alimentario', label: 'Fraude Alimentario' },
      { href: '/inocuidad-alimentaria/alergenos', label: 'Gestión de Alérgenos' },
      { href: '/inocuidad-alimentaria/retirada-producto', label: 'Retirada de Producto' },
      { href: '/inocuidad-alimentaria/simulacros-trazabilidad', label: 'Simulacros de Trazabilidad' },
      { href: '/inocuidad-alimentaria/gestion-crisis', label: 'Gestión de Crisis' },
      { href: '/inocuidad-alimentaria/control-plagas', label: 'Control de Plagas' },
      { href: '/inocuidad-alimentaria/vidrio-plastico', label: 'Vidrio y Plástico Quebradizo' },
      { href: '/inocuidad-alimentaria/manejo-residuos', label: 'Manejo de Residuos' },
      { href: '/inocuidad-alimentaria/cultura', label: 'Cultura de Inocuidad' },
      { href: '/inocuidad-alimentaria/monitoreo-ambiental', label: 'Monitoreo ambiental' },
    ],
  },
  {
    label: 'TI',
    children: [
      { href: '/ti/incidentes', label: 'Incidentes de sistemas' },
      { href: '/ti/dashboard', label: 'Disponibilidad de sistemas' },
    ],
  },
  {
    label: 'Seguridad Patrimonial',
    children: [
      { href: '/seguridad-patrimonial/manual', label: 'Manual (Nave 1 / Nave 2)' },
      {
        href: '/seguridad-patrimonial/sellos',
        label: 'Control de sellos',
        soloPuestos: ['Coordinador del SGI', 'Gerente de operaciones', 'Jefe de Mantenimiento'],
      },
    ],
  },
  {
    label: 'Métricas',
    children: [
      { href: '/quejas/dashboard', label: 'Quejas' },
      { href: '/ac-ap/dashboard', label: 'Acciones correctivas' },
      { href: '/recorridos-bpa/dashboard', label: 'Recorridos BPA' },
      { href: '/verificacion-sgi/dashboard', label: 'Verificación del SGI', soloCoordinador: true },
      { href: '/pnc/dashboard', label: 'Producto no conforme' },
      { href: '/gestion-cambios/dashboard', label: 'Gestión de cambios' },
      { href: '/proveedores/dashboard', label: 'Proveedores', soloCoordinador: true },
      { href: '/matriz-legal/indicadores', label: 'Requisitos legales', soloCoordinador: true },
      {
        href: '/mantenimiento/metricas',
        label: 'Mantenimiento',
        soloPuestos: ['Gerente de operaciones', 'Coordinador del SGI', 'Auxiliar del SGI', 'Jefe de Mantenimiento'],
      },
    ],
  },
  { href: '/pendientes', label: 'Ver lista de pendientes' },
  { href: '/usuarios', label: 'Usuarios', soloCoordinador: true },
  { href: '/metricas-acceso', label: 'Métricas de acceso', soloCoordinador: true },
  { href: '/asesor', label: 'Tu Asesor Bonyard', siempre: true },
]

function iniciales(nombre: string) {
  const partes = nombre.trim().split(/\s+/)
  return ((partes[0]?.[0] ?? '') + (partes[1]?.[0] ?? '')).toUpperCase()
}

export default async function AppShell({
  nombre,
  rol,
  usuarioId,
  activo,
  children,
}: {
  nombre: string
  rol: string
  usuarioId: string
  activo: string
  children: React.ReactNode
}) {
  const esCoordinador = rol === 'coordinador_sgi'

  const supabase = await createClient()
  const { count: noLeidas } = await supabase
    .from('notificaciones')
    .select('id', { count: 'exact', head: true })
    .eq('usuario_id', usuarioId)
    .eq('leido', false)

  const { data: datosUsuario } = await supabase
    .from('usuarios')
    .select('puesto')
    .eq('id', usuarioId)
    .maybeSingle()
  const puesto = datosUsuario?.puesto?.trim()

  const itemsVisibles = NAV.map((item) => {
    if (item.children) {
      const children = item.children.filter(
        (c) => (!c.soloCoordinador || esCoordinador) && (!c.soloPuestos || c.soloPuestos.includes(puesto ?? ''))
      )
      return { ...item, children }
    }
    return item
  }).filter((item) => {
    if (item.soloCoordinador && !esCoordinador) return false
    if (item.soloPuestos && !item.soloPuestos.includes(puesto ?? '')) return false
    if (item.children) return item.children.length > 0
    return true
  })

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between bg-by-primary px-4 py-2 pl-14 md:pl-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 rounded-md bg-white/95 px-1.5 py-1 md:gap-2 md:px-2">
            <Image src="/logo-bonyard.png" alt="Bon Yard" width={72} height={24} className="h-5 w-auto md:h-6" />
            <span className="hidden h-5 w-px bg-black/10 sm:block" />
            <Image src="/logo-sqf.png" alt="SQF" width={40} height={20} className="hidden h-5 w-auto sm:block" />
            <Image src="/logo-iso.png" alt="ISO 9001:2015" width={20} height={20} className="hidden h-5 w-auto sm:block" />
          </div>
          <span className="hidden text-[13px] font-medium text-white md:inline">
            SGD Bonyard <span className="text-by-accent">v1.0</span>
          </span>
        </div>
        <form action="/documentos" className="hidden max-w-sm flex-1 md:mx-4 md:block">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-white/50"
            />
            <input
              type="text"
              name="q"
              placeholder="Buscar documentos..."
              className="h-8 w-full rounded-md border border-white/10 bg-white/10 pl-8 pr-3 text-[12.5px] text-white placeholder:text-white/50 outline-none focus:border-by-accent focus:bg-white/15"
            />
          </div>
        </form>

        <div className="flex items-center gap-3">
          <Link href="/notificaciones" className="relative flex h-6 w-6 items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" className="h-[18px] w-[18px]">
              <path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {!!noLeidas && noLeidas > 0 && (
              <span className="absolute -right-1 -top-1 flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-500 px-[3px] text-[9px] font-medium text-white">
                {noLeidas > 9 ? '9+' : noLeidas}
              </span>
            )}
          </Link>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-by-accent text-[11px] font-medium text-by-primary">
              {iniciales(nombre)}
            </div>
            <div className="hidden leading-tight sm:block">
              <p className="text-[12px] text-white">{nombre}</p>
              <p className="text-[10.5px] text-by-accent">
                {puesto || ROL_LABEL[rol] || rol}
              </p>
            </div>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <MenuLateral items={itemsVisibles} activo={activo} />

        <main className="min-w-0 flex-1 p-3 md:p-4">
          <div className="mb-3">
            <BotonesAtrasActualizar />
          </div>
          {AYUDA_PANTALLAS[activo] && (
            <details className="mb-3 rounded-xl border border-by-accent/30 bg-by-accent/5 px-4 py-2.5 text-[13px] text-by-gray-dark">
              <summary className="cursor-pointer list-none">
                <span className="mr-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-by-accent text-[11px] font-semibold text-by-primary">?</span>
                {AYUDA_PANTALLAS[activo].sirve}
                <span className="ml-2 text-[12px] text-by-primary underline">Cómo se usa</span>
              </summary>
              <ol className="mt-2 list-decimal space-y-0.5 pl-9 text-[12.5px]">
                {AYUDA_PANTALLAS[activo].pasos.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ol>
            </details>
          )}
          <FiltrosTablas>{children}</FiltrosTablas>
        </main>
      </div>
    </div>
  )
}

