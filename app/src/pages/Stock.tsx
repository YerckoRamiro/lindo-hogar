import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { Link } from 'react-router-dom'
import { formatoBs, normalizar } from '../lib/format'
import { useAuth } from '../lib/auth'

type Fila = {
  variante_id: number; producto: string; color: string | null; medida: string | null
  material: string | null; presentacion: string; disponible: number; apartado: number
  stock_minimo: number; precio_contado?: number; precio_credito?: number
}

const PRESENTACION: Record<string, string> = { armado: 'Armado', para_armar: 'Para armar', no_aplica: '' }

export default function Stock() {
  const { perfil } = useAuth()
  const [buscar, setBuscar] = useState('')
  const [soloReponer, setSoloReponer] = useState(false)

  const { data = [], isLoading, error } = useQuery({
    queryKey: ['stock'],
    queryFn: async (): Promise<Fila[]> => {
      // Ojo: en variantes no se usa select('*') porque el costo está oculto (RN-08).
      const [s, v] = await Promise.all([
        supabase.from('v_stock').select('variante_id, producto, color, medida, material, presentacion, disponible, apartado, stock_minimo').order('producto'),
        supabase.from('variantes').select('id, precio_contado, precio_credito'),
      ])
      if (s.error) throw s.error
      const precios = new Map((v.data ?? []).map((p) => [p.id, p]))
      return (s.data as Fila[]).map((f) => ({ ...f, ...precios.get(f.variante_id) }))
    },
  })

  const filas = useMemo(() => {
    const q = normalizar(buscar.trim())
    return data.filter((f) =>
      (!soloReponer || f.disponible <= f.stock_minimo) &&
      (!q || normalizar([f.producto, f.color, f.medida, f.material].join(' ')).includes(q)))
  }, [data, buscar, soloReponer])

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Inventario</h1>
        <div className="flex gap-2">
          {perfil?.rol === 'propietario' && <Link to="/catalogo" className="btn-secundario">Catálogo y precios</Link>}
          {perfil?.rol !== 'vendedor' && <Link to="/conteo" className="btn-borde">Conteo físico</Link>}
        </div>
      </div>
      <p className="text-cafe/70">Qué hay, en qué color y medida, y qué falta reponer.</p>

      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <input className="campo" placeholder="Buscar producto, color o medida…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        <label className="flex shrink-0 items-center gap-2 font-bold text-verde">
          <input type="checkbox" className="h-5 w-5 accent-terracota" checked={soloReponer} onChange={(e) => setSoloReponer(e.target.checked)} />
          Solo por reponer
        </label>
      </div>

      {error && <p className="mt-4 text-[#A3262A]">No se pudo cargar el inventario.</p>}
      {isLoading && <p className="mt-4 text-cafe/70">Cargando…</p>}

      {/* Tabla (computadora) */}
      <div className="mt-4 hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-arena md:block">
        <table className="w-full text-left">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest text-cafe/80">
            <tr><th className="p-3">Producto</th><th className="p-3">Características</th><th className="p-3 text-right">Contado</th><th className="p-3 text-right">Crédito</th><th className="p-3 text-center">Disponible</th><th className="p-3">Estado</th></tr>
          </thead>
          <tbody className="divide-y divide-arena">
            {filas.map((f) => (
              <tr key={f.variante_id}>
                <td className="p-3 font-bold text-verde">{f.producto}</td>
                <td className="p-3 text-sm">{caracteristicas(f)}</td>
                <td className="p-3 text-right">{formatoBs(f.precio_contado)}</td>
                <td className="p-3 text-right">{formatoBs(f.precio_credito)}</td>
                <td className="p-3 text-center text-lg font-black">{f.disponible}{f.apartado > 0 && <span className="block text-xs font-bold text-dorado-oscuro">{f.apartado} apartado</span>}</td>
                <td className="p-3"><Estado f={f} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Tarjetas (celular) */}
      <ul className="mt-4 flex flex-col gap-3 md:hidden">
        {filas.map((f) => (
          <li key={f.variante_id} className="tarjeta">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-extrabold text-verde">{f.producto}</p>
                <p className="text-sm">{caracteristicas(f)}</p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-black leading-none">{f.disponible}</p>
                <p className="text-xs">disponible</p>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm"><b>{formatoBs(f.precio_contado)}</b> contado · {formatoBs(f.precio_credito)} crédito</p>
              <Estado f={f} />
            </div>
          </li>
        ))}
      </ul>
      {!isLoading && filas.length === 0 && <p className="mt-4 text-cafe/70">No hay productos con ese filtro.</p>}
    </div>
  )
}

const caracteristicas = (f: Fila) =>
  [f.color, f.medida, f.material, PRESENTACION[f.presentacion]].filter(Boolean).join(' · ')

function Estado({ f }: { f: Fila }) {
  if (f.disponible <= 0) return <span className="chip-atrasado">Agotado</span>
  if (f.disponible <= f.stock_minimo) return <span className="chip-por-vencer">Por reponer</span>
  return <span className="chip-al-dia">Hay stock</span>
}
