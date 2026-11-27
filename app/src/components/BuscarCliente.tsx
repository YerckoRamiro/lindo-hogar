import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { COLUMNAS_CLIENTE, type Cliente } from '../lib/datos'
import { normalizar } from '../lib/format'
import { ClienteForm } from './ClienteForm'

/** Busca un cliente por nombre o CI, o lo registra en el momento. */
export function BuscarCliente({ onElegir }: { onElegir: (c: Cliente) => void }) {
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const texto = q.trim()
  const { data = [], isFetching } = useQuery({
    queryKey: ['buscar-cliente', texto],
    enabled: texto.length >= 2,
    queryFn: async () => {
      // Sin tildes: "jose" encuentra a "José" (columna clientes.busqueda, migración 0900)
      const { data, error } = await supabase.from('clientes').select(COLUMNAS_CLIENTE)
        .ilike('busqueda', `%${normalizar(texto).replace(/[%_]/g, '')}%`).order('nombre').limit(8)
      if (error) throw error
      return data as Cliente[]
    },
  })

  if (nuevo) return <div className="tarjeta"><ClienteForm onGuardado={(c) => { setNuevo(false); onElegir(c) }} onCancelar={() => setNuevo(false)} /></div>

  return (
    <div>
      <div className="flex gap-2">
        <input className="campo" placeholder="Nombre, CI o celular del cliente…" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn-borde shrink-0" onClick={() => setNuevo(true)}>+ Nuevo</button>
      </div>
      {texto.length >= 2 && (
        <ul className="mt-2 divide-y divide-arena rounded-xl bg-white ring-1 ring-arena">
          {data.map((c) => (
            <li key={c.id}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-crema" onClick={() => onElegir(c)}>
                <b className="text-verde">{c.nombre}</b> <span className="text-sm">· CI {c.ci} · {c.celular}</span>
                {c.es_cliente_fijo && <span className="chip-al-dia ml-2">Fijo</span>}
              </button>
            </li>
          ))}
          {!isFetching && data.length === 0 && <li className="px-3 py-2 text-sm">Sin resultados. Usa “+ Nuevo”.</li>}
        </ul>
      )}
    </div>
  )
}
