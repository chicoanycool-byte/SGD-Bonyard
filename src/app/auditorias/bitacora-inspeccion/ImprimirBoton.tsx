'use client'

export default function ImprimirBoton() {
  return (
    <button type="button" onClick={() => window.print()} className="rounded-md bg-by-accent px-4 py-2 text-[13px] text-white print:hidden">
      Descargar PDF (elige Guardar como PDF)
    </button>
  )
}
