import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha, normalizar } from '../lib/format'
import { MEDIOS, hoyISO, mensajeError, sumarDias, useConfig, type MedioPago, type ProductoVenta } from '../lib/datos'
import { ElegirProducto, ElegirSeries } from '../components/ElegirProducto'

const hora = (f: string) => new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit' }).format(new Date(f))

export default function Ventas() {
  const [desde, setDesde] = useState(sumarDias(hoyISO(), -7))
  const [q, setQ] = useState('')
  const { data = [], isLoading } = useQuery({
    queryKey: ['ventas', desde],
    queryFn: async () => {
      const { data, error } = await supabase.from('ventas')
        .select('id, numero, tipo, total, estado, medio_pago, creado_en, apartado_id, clientes(nombre), perfiles!ventas_vendedor_id_fkey(nombre)')
        .gte('creado_en', `${desde}T00:00:00-04:00`).order('creado_en', { ascending: false }).limit(300)
      if (error) throw error
      return data as any[]
    },
  })
  const t = normalizar(q.trim())
  const filas = data.filter((v) => !t || normalizar(`${v.numero} ${v.clientes?.nombre ?? ''}`).includes(t))
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Ventas</h1>
        <Link to="/vender" className="btn-principal">+ Nueva venta</Link>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <input className="campo" placeholder="Buscar N° de venta o cliente…" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="flex shrink-0 items-center gap-2 text-sm font-bold text-verde">Desde<input type="date" className="campo" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
      </div>
      {isLoading && <p className="mt-4">Cargando…</p>}
      <ul className="mt-4 divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {filas.map((v) => (
          <li key={v.id}>
            <Link to={`/ventas/${v.id}`} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-crema ${v.estado === 'anulada' ? 'opacity-50' : ''}`}>
              <span><b className="text-verde">Venta N° {v.numero}</b> · {v.tipo === 'credito' ? 'A crédito' : v.apartado_id ? 'Apartado' : 'Al contado'}{v.clientes && ` · ${v.clientes.nombre}`}
                <span className="block text-sm">{formatoFecha(v.creado_en)} {hora(v.creado_en)} · {v.perfiles?.nombre}{v.medio_pago && ` · ${MEDIOS[v.medio_pago as MedioPago]}`}</span></span>
              <span className="flex items-center gap-2"><b className={v.estado === 'anulada' ? 'line-through' : ''}>{formatoBs(v.total)}</b>{v.estado === 'anulada' && <span className="chip-atrasado">Anulada</span>}</span>
            </Link>
          </li>
        ))}
        {!isLoading && filas.length === 0 && <li className="px-4 py-3 text-cafe/70">Sin ventas en este período.</li>}
      </ul>
    </div>
  )
}

type ItemVenta = { id: number; variante_id: number; cantidad: number; precio_lista: number; precio_unitario: number; subtotal: number; nombre: string; lleva_serie: boolean; series: string[]; devuelto: number }

export function VentaDetalle() {
  const { id } = useParams()
  const ventaId = Number(id)
  const { perfil } = useAuth()
  const esDuena = perfil?.rol === 'propietario'
  const qc = useQueryClient()
  const { data: cfg } = useConfig()
  const [accion, setAccion] = useState<'cambio' | 'entrega' | null>(null)
  const refrescar = () => qc.invalidateQueries()

  const { data } = useQuery({
    queryKey: ['venta', ventaId],
    queryFn: async () => {
      const [v, it, se, en, dev, cr] = await Promise.all([
        supabase.from('ventas').select('id, numero, tipo, total, total_lista, estado, medio_pago, creado_en, factura_numero, factura_nit, motivo_anulacion, apartado_id, clientes(id, nombre, celular, direccion), perfiles!ventas_vendedor_id_fkey(nombre)').eq('id', ventaId).single(),
        supabase.from('venta_items').select('id, variante_id, cantidad, precio_lista, precio_unitario, subtotal, variantes(color, medida, productos(nombre, lleva_serie))').eq('venta_id', ventaId),
        supabase.from('unidades_serie').select('numero_serie, venta_item_id, venta_items!inner(venta_id)').eq('venta_items.venta_id', ventaId),
        supabase.from('entregas').select('id, direccion, fecha_programada, estado, costo_envio').eq('venta_id', ventaId),
        supabase.from('devoluciones').select('id, motivo, creado_en, devolucion_items(venta_item_id, cantidad, vuelve_a_stock)').eq('venta_id', ventaId),
        supabase.from('creditos').select('id, numero_contrato').eq('venta_id', ventaId).maybeSingle(),
      ])
      if (v.error) throw v.error
      const devuelto = new Map<number, number>()
      for (const d of (dev.data ?? []) as any[]) for (const i of d.devolucion_items) devuelto.set(i.venta_item_id, (devuelto.get(i.venta_item_id) ?? 0) + i.cantidad)
      const items: ItemVenta[] = ((it.data ?? []) as any[]).map((i) => ({
        ...i, nombre: [i.variantes?.productos?.nombre, i.variantes?.color, i.variantes?.medida].filter(Boolean).join(' · '),
        lleva_serie: !!i.variantes?.productos?.lleva_serie,
        series: ((se.data ?? []) as any[]).filter((s) => s.venta_item_id === i.id).map((s) => s.numero_serie),
        devuelto: devuelto.get(i.id) ?? 0,
      }))
      return { v: v.data as any, items, entregas: (en.data ?? []) as any[], devoluciones: (dev.data ?? []) as any[], credito: cr.data as any }
    },
  })

  const anular = useMutation({
    mutationFn: async (motivo: string) => { const { error } = await supabase.rpc('anular_venta', { p_venta_id: ventaId, p_motivo: motivo }); if (error) throw error },
    onSuccess: refrescar,
  })

  if (!data) return <p>Cargando…</p>
  const { v, items, entregas, devoluciones, credito } = data
  const horas = (Date.now() - new Date(v.creado_en).getTime()) / 3_600_000
  const dentroPlazo = horas <= Number(cfg?.horas_cambio ?? 24)
  const activa = v.estado === 'completada'

  return (
    <div className="flex flex-col gap-4">
      <Link to="/ventas" className="text-sm font-bold text-verde">← Ventas</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titulo">Venta N° {v.numero} {v.estado === 'anulada' && <span className="chip-atrasado align-middle">Anulada</span>}</h1>
          <p>{formatoFecha(v.creado_en)} {hora(v.creado_en)} · {v.tipo === 'credito' ? 'A crédito' : v.apartado_id ? 'Apartado completado' : 'Al contado'} · Vendió {v.perfiles?.nombre}</p>
          {v.clientes && <p><Link to={`/clientes/${v.clientes.id}`} className="font-bold text-verde hover:underline">{v.clientes.nombre}</Link> · {v.clientes.celular}</p>}
          {v.factura_numero && <p className="text-sm">Factura N° {v.factura_numero}{v.factura_nit && ` · NIT ${v.factura_nit}`}</p>}
          {credito && <Link to={`/cobrar/${credito.id}`} className="text-sm font-bold text-verde hover:underline">Ver crédito · Contrato N° {credito.numero_contrato} →</Link>}
          {v.motivo_anulacion && <p className="text-sm">Motivo de anulación: {v.motivo_anulacion}</p>}
        </div>
        {(
          <div className="flex flex-wrap gap-2">
            <Link className="btn-borde" to={`/imprimir/venta/${ventaId}`}>Nota de venta</Link>
            {credito && <Link className="btn-borde" to={`/imprimir/contrato/${credito.id}`}>Contrato</Link>}
            {activa && (dentroPlazo || esDuena) && <button className="btn-secundario" onClick={() => setAccion('cambio')}>Cambio de producto</button>}
            {activa && entregas.length === 0 && <button className="btn-borde" onClick={() => setAccion('entrega')}>Programar entrega</button>}
            {activa && esDuena && <button className="btn-borde" disabled={anular.isPending} onClick={() => { const m = window.prompt('Motivo de la anulación (se devuelve el stock y se anulan los pagos del crédito)'); if (m?.trim()) anular.mutate(m) }}>Anular venta</button>}
          </div>
        )}
      </div>
      {activa && !dentroPlazo && !esDuena && <p className="text-sm text-dorado-oscuro">Pasaron más de {cfg?.horas_cambio ?? 24} horas: el cambio solo lo autoriza la dueña.</p>}
      {anular.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(anular.error)}</p>}

      <section className="overflow-x-auto rounded-2xl bg-white ring-1 ring-arena">
        <table className="w-full text-sm">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">Producto</th><th className="p-2">Cant.</th><th className="p-2 text-right">Precio</th><th className="p-2 text-right">Subtotal</th></tr></thead>
          <tbody className="divide-y divide-arena">
            {items.map((i) => (
              <tr key={i.id}>
                <td className="p-2"><b className="text-verde">{i.nombre}</b>{i.series.length > 0 && <span className="block text-xs">Serie: {i.series.join(', ')}</span>}{i.devuelto > 0 && <span className="block text-xs text-terracota">{i.devuelto} cambiado(s)</span>}</td>
                <td className="p-2 text-center">{i.cantidad}</td>
                <td className="p-2 text-right">{formatoBs(i.precio_unitario)}{i.precio_lista > i.precio_unitario && <span className="block text-xs">rebaja {formatoBs(i.precio_lista - i.precio_unitario)}</span>}</td>
                <td className="p-2 text-right">{formatoBs(i.subtotal)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={3} className="p-2 text-right font-extrabold">Total</td><td className="p-2 text-right font-black">{formatoBs(v.total)}</td></tr></tfoot>
        </table>
      </section>

      {accion === 'cambio' && <Cambio ventaId={ventaId} tipo={v.tipo} items={items} onListo={() => { setAccion(null); refrescar() }} onCancelar={() => setAccion(null)} />}
      {accion === 'entrega' && <ProgramarEntrega ventaId={ventaId} direccion={v.clientes?.direccion ?? ''} onListo={() => { setAccion(null); refrescar() }} onCancelar={() => setAccion(null)} />}

      {entregas.map((e) => (
        <p key={e.id} className="tarjeta text-sm"><b className="text-verde">Entrega:</b> {e.direccion} · {formatoFecha(e.fecha_programada + 'T12:00:00')} · {e.estado.replace('_', ' ')} · envío {formatoBs(e.costo_envio)} · <Link to="/entregas" className="font-bold text-verde underline">Ver entregas</Link></p>
      ))}
      {devoluciones.map((d) => <p key={d.id} className="tarjeta text-sm"><b className="text-verde">Cambio</b> del {formatoFecha(d.creado_en)}: {d.motivo}</p>)}
    </div>
  )
}

/** Cambio de producto: mismo valor, sin devolución de dinero (RN-38). */
function Cambio({ ventaId, tipo, items, onListo, onCancelar }: { ventaId: number; tipo: string; items: ItemVenta[]; onListo: () => void; onCancelar: () => void }) {
  const [motivo, setMotivo] = useState('')
  const [dev, setDev] = useState<Record<number, { cantidad: number; vuelve: boolean; series: string[] }>>({})
  const [nuevos, setNuevos] = useState<{ p: ProductoVenta; cantidad: number; series: string[] }[]>([])
  const precio = (p: ProductoVenta) => (tipo === 'credito' ? p.precio_credito : p.precio_contado)
  const vDev = items.reduce((s, i) => s + (dev[i.id]?.cantidad ?? 0) * Number(i.precio_lista), 0)
  const vEnt = nuevos.reduce((s, n) => s + n.cantidad * precio(n.p), 0)
  const guardar = useMutation({
    mutationFn: async () => {
      const p = {
        venta_id: ventaId, motivo,
        devuelve: items.filter((i) => dev[i.id]?.cantidad).map((i) => ({ venta_item_id: i.id, cantidad: dev[i.id].cantidad, vuelve_a_stock: dev[i.id].vuelve, series: dev[i.id].series.filter(Boolean) })),
        entrega: nuevos.map((n) => ({ variante_id: n.p.id, cantidad: n.cantidad, series: n.p.lleva_serie ? n.series : undefined })),
      }
      const { error } = await supabase.rpc('registrar_cambio', { p })
      if (error) throw error
    },
    onSuccess: onListo,
  })
  return (
    <section className="tarjeta">
      <h2 className="font-extrabold text-verde">Cambio de producto</h2>
      <p className="mb-3 text-sm">Se cambia por productos del mismo valor. No se devuelve dinero.</p>
      <p className="etiqueta">Lo que devuelve el cliente</p>
      <ul className="flex flex-col gap-2">
        {items.filter((i) => i.cantidad > i.devuelto).map((i) => {
          const d = dev[i.id] ?? { cantidad: 0, vuelve: true, series: [] }
          return (
            <li key={i.id} className="rounded-xl bg-crema p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><b className="text-verde">{i.nombre}</b> · {formatoBs(i.precio_lista)}</span>
                <span className="flex items-center gap-3 text-sm">
                  <input type="number" min={0} max={i.cantidad - i.devuelto} className="campo w-20" value={d.cantidad} onChange={(e) => setDev({ ...dev, [i.id]: { ...d, cantidad: Math.max(0, Math.min(i.cantidad - i.devuelto, Number(e.target.value) || 0)) } })} />
                  <label className="flex items-center gap-1"><input type="checkbox" className="accent-terracota" checked={d.vuelve} onChange={(e) => setDev({ ...dev, [i.id]: { ...d, vuelve: e.target.checked } })} />Vuelve a la venta</label>
                </span>
              </div>
              {!d.vuelve && d.cantidad > 0 && <p className="mt-1 text-xs text-dorado-oscuro">No vuelve al stock (con falla). Si corresponde, abre un reclamo al proveedor.</p>}
              {i.lleva_serie && d.cantidad > 0 && (
                <select multiple className="campo mt-2" value={d.series} onChange={(e) => setDev({ ...dev, [i.id]: { ...d, series: Array.from(e.target.selectedOptions).map((o) => o.value).slice(0, d.cantidad) } })}>
                  {i.series.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )}
            </li>
          )
        })}
      </ul>
      <p className="etiqueta mt-4">Lo que se le entrega</p>
      <ElegirProducto precio={tipo === 'credito' ? 'credito' : 'contado'} onElegir={(p) => !nuevos.some((n) => n.p.id === p.id) && setNuevos([...nuevos, { p, cantidad: 1, series: [] }])} />
      <ul className="mt-2 flex flex-col gap-2">
        {nuevos.map((n, k) => (
          <li key={n.p.id} className="rounded-xl bg-crema p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span><b className="text-verde">{n.p.producto}</b> · {n.p.detalle} · {formatoBs(precio(n.p))}</span>
              <span className="flex items-center gap-2">
                <input type="number" min={1} max={n.p.disponible} className="campo w-20" value={n.cantidad} onChange={(e) => setNuevos(nuevos.map((x, j) => j === k ? { ...x, cantidad: Math.max(1, Math.min(n.p.disponible, Number(e.target.value) || 1)) } : x))} />
                <button type="button" className="text-sm font-bold text-terracota" onClick={() => setNuevos(nuevos.filter((_, j) => j !== k))}>Quitar</button>
              </span>
            </div>
            {n.p.lleva_serie && <ElegirSeries varianteId={n.p.id} cantidad={n.cantidad} valor={n.series} onCambio={(s) => setNuevos(nuevos.map((x, j) => j === k ? { ...x, series: s } : x))} />}
          </li>
        ))}
      </ul>
      <p className={`mt-3 font-bold ${vDev === vEnt ? 'text-verde' : 'text-terracota'}`}>Devuelve {formatoBs(vDev)} · Recibe {formatoBs(vEnt)}{vDev !== vEnt && ' · deben ser iguales'}</p>
      <input className="campo mt-3" placeholder="Motivo del cambio (obligatorio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <div className="mt-3 flex gap-3">
        <button className="btn-principal" disabled={!motivo.trim() || vDev === 0 || vDev !== vEnt || guardar.isPending} onClick={() => guardar.mutate()}>Registrar cambio</button>
        <button className="btn-borde" onClick={onCancelar}>Cancelar</button>
      </div>
    </section>
  )
}

function ProgramarEntrega({ ventaId, direccion, onListo, onCancelar }: { ventaId: number; direccion: string; onListo: () => void; onCancelar: () => void }) {
  const [f, setF] = useState({ direccion, referencia: '', fecha: hoyISO(), costo: '' })
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('programar_entrega', { p_venta_id: ventaId, p_direccion: f.direccion, p_fecha: f.fecha, p_costo_envio: Number(f.costo || 0), p_referencia: f.referencia || null })
      if (error) throw error
    },
    onSuccess: onListo,
  })
  return (
    <section className="tarjeta grid gap-3 sm:grid-cols-2">
      <h2 className="font-extrabold text-verde sm:col-span-2">Programar entrega</h2>
      <input className="campo" placeholder="Dirección *" value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} />
      <input className="campo" placeholder="Referencia" value={f.referencia} onChange={(e) => setF({ ...f, referencia: e.target.value })} />
      <label className="text-sm">Fecha<input type="date" className="campo mt-1" value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
      <label className="text-sm">Costo de envío (Bs)<input type="number" min={0} className="campo mt-1" value={f.costo} onChange={(e) => setF({ ...f, costo: e.target.value })} /></label>
      {guardar.error && <p className="text-sm font-bold text-[#A3262A] sm:col-span-2">{mensajeError(guardar.error)}</p>}
      <div className="flex gap-3 sm:col-span-2"><button className="btn-principal" disabled={!f.direccion.trim() || guardar.isPending} onClick={() => guardar.mutate()}>Guardar</button><button className="btn-borde" onClick={onCancelar}>Cancelar</button></div>
    </section>
  )
}
