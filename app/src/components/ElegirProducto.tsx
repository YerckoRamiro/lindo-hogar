import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs, normalizar } from '../lib/format'
import { useProductosVenta, type ProductoVenta } from '../lib/datos'

/** Buscador de productos con stock disponible. */
export function ElegirProducto({ onElegir, precio = 'contado' }: { onElegir: (p: ProductoVenta) => void; precio?: 'contado' | 'credito' }) {
  const { data: productos = [] } = useProductosVenta()
  const [q, setQ] = useState('')
  const res = useMemo(() => {
    const t = normalizar(q.trim())
    return t.length < 2 ? [] : productos.filter((p) => normalizar(`${p.producto} ${p.detalle}`).includes(t)).slice(0, 8)
  }, [q, productos])
  return (
    <div>
      <input className="campo" placeholder="Buscar producto, color o medida…" value={q} onChange={(e) => setQ(e.target.value)} />
      {res.length > 0 && (
        <ul className="mt-2 divide-y divide-arena rounded-xl bg-white ring-1 ring-arena">
          {res.map((p) => (
            <li key={p.id}>
              <button type="button" disabled={p.disponible <= 0} onClick={() => { setQ(''); onElegir(p) }}
                className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-crema disabled:opacity-50">
                <span><b className="text-verde">{p.producto}</b><span className="block text-sm">{p.detalle}</span></span>
                <span className="text-right text-sm"><b>{formatoBs(precio === 'credito' ? p.precio_credito : p.precio_contado)}</b><span className="block">{p.disponible} disp.</span></span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/** Un selector de N° de serie por unidad, con las series en stock de la variante. */
export function ElegirSeries({ varianteId, cantidad, valor, onCambio }: { varianteId: number; cantidad: number; valor: string[]; onCambio: (s: string[]) => void }) {
  const { data = [] } = useQuery({
    queryKey: ['series-variante', varianteId],
    queryFn: async () => ((await supabase.from('unidades_serie').select('numero_serie').eq('variante_id', varianteId).eq('estado', 'en_stock').order('numero_serie')).data ?? []) as { numero_serie: string }[],
  })
  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2">
      {Array.from({ length: cantidad }, (_, k) => (
        <select key={k} className="campo" value={valor[k] ?? ''} onChange={(e) => { const s = [...valor]; s[k] = e.target.value; onCambio(s) }}>
          <option value="">N° de serie unidad {k + 1}…</option>
          {data.filter((s) => s.numero_serie === valor[k] || !valor.includes(s.numero_serie)).map((s) => <option key={s.numero_serie} value={s.numero_serie}>{s.numero_serie}</option>)}
        </select>
      ))}
    </div>
  )
}
