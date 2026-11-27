import type { ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { Simbolo } from './Logo'

export type Tienda = { nombre: string; razon: string; direccion?: string; ciudad: string; telefonos: string[]; propietario?: string; lema?: string }

export function useTienda() {
  return useQuery({
    queryKey: ['tienda'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from('configuracion').select('clave, valor').in('clave', ['tienda', 'plantilla_contrato', 'clausula_contrato'])
      const m = Object.fromEntries((data ?? []).map((r) => [r.clave, r.valor]))
      return { tienda: m.tienda as Tienda, plantilla: String(m.plantilla_contrato ?? ''), clausula: String(m.clausula_contrato ?? '') }
    },
  })
}

/** Hoja imprimible (A4). En el celular o la PC: Imprimir → "Guardar como PDF". */
export function Hoja({ titulo, children, media = false }: { titulo: string; children: ReactNode; media?: boolean }) {
  const navegar = useNavigate()
  const { data } = useTienda()
  const t = data?.tienda
  return (
    <div className="min-h-full bg-crema print:bg-white">
      <div className="no-imprimir sticky top-0 z-10 flex items-center justify-between gap-2 bg-verde px-4 py-3">
        <button className="font-bold text-crema" onClick={() => navegar(-1)}>← Volver</button>
        <button className="btn-principal" onClick={() => { document.title = titulo; window.print() }}>Imprimir / Guardar PDF</button>
      </div>
      <article className={`hoja mx-auto my-6 bg-white p-8 text-[13px] leading-relaxed text-black shadow print:my-0 print:p-0 print:shadow-none ${media ? 'max-w-[680px]' : 'max-w-[794px]'}`}>
        <header className="flex items-start justify-between gap-4 border-b-2 border-verde pb-3">
          <div className="flex items-center gap-3">
            <Simbolo className="h-14 w-auto" />
            <div className="leading-tight">
              <p className="text-xs font-extrabold tracking-widest text-verde">COMERCIAL MUEBLERÍA</p>
              <p className="text-2xl font-black"><span className="text-terracota">Lindo</span> <span className="text-verde">Hogar</span></p>
            </div>
          </div>
          <div className="text-right text-xs leading-snug">
            {t?.direccion && <p>{t.direccion}</p>}
            {t?.telefonos && <p>Cel: {t.telefonos.join(' - ')}</p>}
            <p>{t?.ciudad}</p>
          </div>
        </header>
        {children}
      </article>
    </div>
  )
}

export function Firmas({ izquierda, derecha, extra }: { izquierda: [string, string]; derecha: [string, string]; extra?: [string, string] }) {
  const F = ({ t, n }: { t: string; n: string }) => (
    <div className="flex-1 text-center">
      <div className="mx-auto mb-1 mt-16 w-56 border-t border-black" />
      <p className="font-bold">{t}</p>
      <p className="uppercase">{n}</p>
    </div>
  )
  return (
    <div className="mt-6 flex flex-wrap justify-between gap-6 break-inside-avoid">
      <F t={izquierda[0]} n={izquierda[1]} />
      <F t={derecha[0]} n={derecha[1]} />
      {extra && <F t={extra[0]} n={extra[1]} />}
    </div>
  )
}
