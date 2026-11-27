import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs, normalizar } from '../lib/format'
import { mensajeError, useProveedores } from '../lib/datos'

type Variante = { id: number; sku: string; color: string | null; medida: string | null; material: string | null; presentacion: string; precio_contado: number; precio_credito: number; a_cuenta_sugerida: number | null; stock_minimo: number; activo: boolean }
type Producto = { id: number; tipo: string; marca: string; modelo: string; nombre: string; lleva_serie: boolean; activo: boolean; categorias: { nombre: string } | null; variantes: Variante[] }
const PRES: Record<string, string> = { armado: 'Armado', para_armar: 'Para armar', no_aplica: 'No aplica' }

/** Catálogo, precios, costos y stock. Solo la dueña (RN-08). */
export default function Catalogo() {
  const qc = useQueryClient()
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const refrescar = () => ['catalogo', 'stock', 'productos-venta', 'resumen-inicio'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))

  const { data, isLoading } = useQuery({
    queryKey: ['catalogo'],
    queryFn: async () => {
      const [p, c, s] = await Promise.all([
        supabase.from('productos').select('id, tipo, marca, modelo, nombre, lleva_serie, activo, categorias(nombre), variantes(id, sku, color, medida, material, presentacion, precio_contado, precio_credito, a_cuenta_sugerida, stock_minimo, activo)').order('nombre'),
        supabase.rpc('costos_variantes'),
        supabase.from('v_stock').select('variante_id, disponible, apartado'),
      ])
      if (p.error) throw p.error
      return {
        productos: p.data as unknown as Producto[],
        costo: new Map(((c.data ?? []) as any[]).map((r) => [r.variante_id, Number(r.costo_ultimo)])),
        stock: new Map(((s.data ?? []) as any[]).map((r) => [r.variante_id, Number(r.disponible) + Number(r.apartado)])),
      }
    },
  })
  const t = normalizar(q.trim())
  const productos = (data?.productos ?? []).filter((p) => !t || normalizar(p.nombre).includes(t))

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Catálogo y precios</h1>
        <button className="btn-principal" onClick={() => setNuevo(true)}>+ Nuevo producto</button>
      </div>
      <p className="text-cafe/70">Producto = tipo + marca + modelo. Cada variante (color, medida, material, presentación) tiene su precio y su stock.</p>
      {nuevo && <ProductoForm onListo={() => { setNuevo(false); refrescar() }} onCancelar={() => setNuevo(false)} />}
      <input className="campo mt-4" placeholder="Buscar producto…" value={q} onChange={(e) => setQ(e.target.value)} />
      {isLoading && <p className="mt-4">Cargando…</p>}
      <ul className="mt-4 flex flex-col gap-4">
        {productos.map((p) => <ProductoTarjeta key={p.id} p={p} costo={data!.costo} stock={data!.stock} onCambio={refrescar} />)}
      </ul>
    </div>
  )
}

function ProductoForm({ onListo, onCancelar }: { onListo: () => void; onCancelar: () => void }) {
  const { data: categorias = [], refetch } = useQuery({
    queryKey: ['categorias'],
    queryFn: async () => (await supabase.from('categorias').select('id, nombre').eq('activo', true).order('nombre')).data ?? [],
  })
  const [f, setF] = useState({ categoria_id: '', tipo: '', marca: '', modelo: '', lleva_serie: false })
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('productos').insert({ ...f, categoria_id: Number(f.categoria_id), tipo: f.tipo.trim(), marca: f.marca.trim(), modelo: f.modelo.trim() })
      if (error) throw error
    },
    onSuccess: onListo,
  })
  async function nuevaCategoria() {
    const nombre = window.prompt('Nombre de la categoría nueva')?.trim()
    if (!nombre) return
    const { data } = await supabase.from('categorias').insert({ nombre }).select('id').single()
    await refetch(); if (data) setF({ ...f, categoria_id: String(data.id) })
  }
  const enviar = (e: FormEvent) => { e.preventDefault(); guardar.mutate() }
  return (
    <form onSubmit={enviar} className="tarjeta mt-4 grid gap-3 sm:grid-cols-4">
      <label className="etiqueta sm:col-span-4">Categoría
        <div className="mt-1 flex gap-2">
          <select required className="campo font-normal" value={f.categoria_id} onChange={(e) => setF({ ...f, categoria_id: e.target.value })}>
            <option value="">Elegir…</option>{categorias.map((c: any) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
          <button type="button" className="btn-borde shrink-0" onClick={nuevaCategoria}>+ Categoría</button>
        </div>
      </label>
      <input required className="campo" placeholder="Tipo (Ropero, Cocina…)" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })} />
      <input required className="campo" placeholder="Marca" value={f.marca} onChange={(e) => setF({ ...f, marca: e.target.value })} />
      <input required className="campo" placeholder="Modelo" value={f.modelo} onChange={(e) => setF({ ...f, modelo: e.target.value })} />
      <label className="flex items-center gap-2 font-bold text-verde"><input type="checkbox" className="h-5 w-5 accent-terracota" checked={f.lleva_serie} onChange={(e) => setF({ ...f, lleva_serie: e.target.checked })} />Lleva N° de serie</label>
      {guardar.error && <p className="text-sm font-bold text-[#A3262A] sm:col-span-4">{guardar.error && (String((guardar.error as any).code) === '23505' ? 'Ese producto ya existe.' : mensajeError(guardar.error))}</p>}
      <div className="flex gap-3 sm:col-span-4"><button className="btn-principal" disabled={guardar.isPending}>Guardar producto</button><button type="button" className="btn-borde" onClick={onCancelar}>Cancelar</button></div>
    </form>
  )
}

function ProductoTarjeta({ p, costo, stock, onCambio }: { p: Producto; costo: Map<number, number>; stock: Map<number, number>; onCambio: () => void }) {
  const [editar, setEditar] = useState<number | 'nueva' | null>(null)
  const [stockDe, setStockDe] = useState<Variante | null>(null)
  return (
    <li className="tarjeta">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-lg font-extrabold text-verde">{p.nombre}</p>
          <p className="text-sm">{p.categorias?.nombre}{p.lleva_serie && ' · lleva N° de serie'}</p>
        </div>
        <button className="btn-borde" onClick={() => setEditar('nueva')}>+ Variante</button>
      </div>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">Variante</th><th className="p-2 text-right">Contado</th><th className="p-2 text-right">Crédito</th><th className="p-2 text-right">Costo</th><th className="p-2 text-center">Stock</th><th /></tr></thead>
          <tbody className="divide-y divide-arena">
            {p.variantes.map((v) => (
              <tr key={v.id} className={v.activo ? '' : 'opacity-50'}>
                <td className="p-2">{[v.color, v.medida, v.material, v.presentacion !== 'no_aplica' && PRES[v.presentacion]].filter(Boolean).join(' · ') || v.sku}<span className="block text-xs text-cafe/60">{v.sku}</span></td>
                <td className="p-2 text-right">{formatoBs(v.precio_contado)}</td><td className="p-2 text-right">{formatoBs(v.precio_credito)}</td>
                <td className="p-2 text-right">{formatoBs(costo.get(v.id))}</td>
                <td className="p-2 text-center font-black">{stock.get(v.id) ?? 0}<span className="block text-xs font-normal">mín. {v.stock_minimo}</span></td>
                <td className="p-2 text-right whitespace-nowrap">
                  <button className="font-bold text-verde hover:underline" onClick={() => setEditar(v.id)}>Editar</button>{' · '}
                  <button className="font-bold text-terracota hover:underline" onClick={() => setStockDe(v)}>Stock</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editar !== null && (
        <VarianteForm producto={p} inicial={editar === 'nueva' ? undefined : p.variantes.find((v) => v.id === editar)} costo={typeof editar === 'number' ? costo.get(editar) : undefined}
          onListo={() => { setEditar(null); onCambio() }} onCancelar={() => setEditar(null)} />
      )}
      {stockDe && <StockForm producto={p} v={stockDe} actual={stock.get(stockDe.id) ?? 0} onListo={() => { setStockDe(null); onCambio() }} onCancelar={() => setStockDe(null)} />}
    </li>
  )
}

function VarianteForm({ producto, inicial, costo, onListo, onCancelar }: { producto: Producto; inicial?: Variante; costo?: number; onListo: () => void; onCancelar: () => void }) {
  const skuSugerido = [producto.tipo, producto.modelo].map((s) => s.normalize('NFD').replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase()).join('-') + '-' + (producto.variantes.length + 1)
  const [f, setF] = useState({
    sku: inicial?.sku ?? skuSugerido, color: inicial?.color ?? '', medida: inicial?.medida ?? '', material: inicial?.material ?? '',
    presentacion: inicial?.presentacion ?? 'no_aplica', precio_contado: String(inicial?.precio_contado ?? ''), precio_credito: String(inicial?.precio_credito ?? ''),
    costo_ultimo: costo == null ? '' : String(costo), a_cuenta_sugerida: inicial?.a_cuenta_sugerida == null ? '' : String(inicial.a_cuenta_sugerida),
    stock_minimo: String(inicial?.stock_minimo ?? 1), activo: inicial?.activo ?? true,
  })
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })
  const guardar = useMutation({
    mutationFn: async () => {
      const datos = {
        sku: f.sku.trim(), color: f.color.trim() || null, medida: f.medida.trim() || null, material: f.material.trim() || null, presentacion: f.presentacion,
        precio_contado: Number(f.precio_contado), precio_credito: Number(f.precio_credito), costo_ultimo: Number(f.costo_ultimo || 0),
        a_cuenta_sugerida: f.a_cuenta_sugerida === '' ? null : Number(f.a_cuenta_sugerida), stock_minimo: Number(f.stock_minimo || 0), activo: f.activo,
      }
      const { error } = inicial
        ? await supabase.from('variantes').update(datos).eq('id', inicial.id)
        : await supabase.from('variantes').insert({ ...datos, producto_id: producto.id })
      if (error) throw error
    },
    onSuccess: onListo,
  })
  const enviar = (e: FormEvent) => { e.preventDefault(); guardar.mutate() }
  const err = guardar.error as any
  return (
    <form onSubmit={enviar} className="mt-3 grid gap-3 rounded-xl bg-crema p-3 sm:grid-cols-4">
      <p className="font-extrabold text-verde sm:col-span-4">{inicial ? 'Editar variante' : 'Nueva variante'}</p>
      <label className="text-sm">Código (SKU)<input required className="campo mt-1" value={f.sku} onChange={set('sku')} /></label>
      <label className="text-sm">Color<input className="campo mt-1" value={f.color} onChange={set('color')} /></label>
      <label className="text-sm">Medida<input className="campo mt-1" value={f.medida} onChange={set('medida')} /></label>
      <label className="text-sm">Material<input className="campo mt-1" value={f.material} onChange={set('material')} /></label>
      <label className="text-sm">Presentación<select className="campo mt-1" value={f.presentacion} onChange={set('presentacion')}>{Object.entries(PRES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      <label className="text-sm">Precio contado<input required type="number" min={0} className="campo mt-1" value={f.precio_contado} onChange={set('precio_contado')} /></label>
      <label className="text-sm">Precio crédito<input required type="number" min={0} className="campo mt-1" value={f.precio_credito} onChange={set('precio_credito')} /></label>
      <label className="text-sm">Costo<input type="number" min={0} className="campo mt-1" value={f.costo_ultimo} onChange={set('costo_ultimo')} /></label>
      <label className="text-sm">A cuenta sugerido (500–3.000)<input type="number" min={500} max={3000} className="campo mt-1" value={f.a_cuenta_sugerida} onChange={set('a_cuenta_sugerida')} /></label>
      <label className="text-sm">Stock mínimo<input type="number" min={0} className="campo mt-1" value={f.stock_minimo} onChange={set('stock_minimo')} /></label>
      {inicial && <label className="flex items-center gap-2 text-sm font-bold text-verde"><input type="checkbox" className="h-5 w-5 accent-terracota" checked={f.activo} onChange={(e) => setF({ ...f, activo: e.target.checked })} />Se sigue vendiendo</label>}
      {err && <p className="text-sm font-bold text-[#A3262A] sm:col-span-4">{err.code === '23505' ? 'Ya existe una variante con ese código o esas mismas características.' : err.code === '23514' ? 'Revisa: el precio a crédito no puede ser menor al de contado y el a cuenta va de 500 a 3.000.' : mensajeError(err)}</p>}
      <div className="flex gap-3 sm:col-span-4"><button className="btn-principal" disabled={guardar.isPending}>Guardar</button><button type="button" className="btn-borde" onClick={onCancelar}>Cancelar</button></div>
    </form>
  )
}

/** Stock: ajuste con motivo; para productos con N° de serie, carga con sus números. */
function StockForm({ producto, v, actual, onListo, onCancelar }: { producto: Producto; v: Variante; actual: number; onListo: () => void; onCancelar: () => void }) {
  const { data: proveedores = [] } = useProveedores()
  const [cantidad, setCantidad] = useState(String(actual))
  const [motivo, setMotivo] = useState('')
  const [series, setSeries] = useState('')
  const [proveedor, setProveedor] = useState('')
  const lista = series.split(/\n|,/).map((s) => s.trim()).filter(Boolean)
  const guardar = useMutation({
    mutationFn: async () => {
      if (producto.lleva_serie) {
        const { error } = await supabase.rpc('recibir_pedido', { p: { proveedor_id: Number(proveedor), notas: motivo || 'Carga de stock', items: [{ variante_id: v.id, cantidad_recibida: lista.length, resultado: 'conforme', series: lista }] } })
        if (error) throw error
      } else {
        const { error } = await supabase.rpc('ajustar_stock', { p_variante_id: v.id, p_cantidad_nueva: Number(cantidad), p_motivo: motivo })
        if (error) throw error
      }
    },
    onSuccess: onListo,
  })
  return (
    <div className="mt-3 rounded-xl bg-crema p-3">
      <p className="font-extrabold text-verde">Stock de {[v.color, v.medida].filter(Boolean).join(' · ') || v.sku} · hoy hay {actual}</p>
      {producto.lleva_serie ? (
        <div className="mt-2 grid gap-2">
          <p className="text-sm">Este producto lleva N° de serie: escribe uno por línea para cada unidad que entra.</p>
          <select className="campo" value={proveedor} onChange={(e) => setProveedor(e.target.value)}><option value="">Proveedor…</option>{proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select>
          <textarea rows={4} className="campo font-mono" placeholder="N° de serie (uno por línea)" value={series} onChange={(e) => setSeries(e.target.value)} />
          <input className="campo" placeholder="Nota (ej. carga inicial)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
        </div>
      ) : (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <label className="text-sm">Cantidad real<input type="number" min={0} className="campo mt-1" value={cantidad} onChange={(e) => setCantidad(e.target.value)} /></label>
          <label className="text-sm">Motivo (obligatorio)<input className="campo mt-1" placeholder="Carga inicial, rotura, conteo…" value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
        </div>
      )}
      {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <div className="mt-3 flex gap-3">
        <button className="btn-principal" disabled={guardar.isPending || (producto.lleva_serie ? !proveedor || lista.length === 0 : !motivo.trim())} onClick={() => guardar.mutate()}>
          {producto.lleva_serie ? `Cargar ${lista.length} unidad(es)` : 'Guardar ajuste'}
        </button>
        <button className="btn-borde" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  )
}
