import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha, normalizar } from '../lib/format'
import { CANALES, ESTADO_PEDIDO, MEDIOS, hoyISO, mensajeError, useProductosVenta, useProveedores, type MedioPago, type ProductoVenta } from '../lib/datos'
import { Reclamos } from './Proveedores'

type LineaNueva = { variante?: ProductoVenta; descripcion: string; cantidad: number; costo: string }

export function PedidoNuevo() {
  const navegar = useNavigate()
  const { data: proveedores = [] } = useProveedores()
  const { data: productos = [] } = useProductosVenta()
  const [proveedor, setProveedor] = useState('')
  const [canal, setCanal] = useState('whatsapp')
  const [condicion, setCondicion] = useState<'credito' | 'contado'>('credito')
  const [fechaPago, setFechaPago] = useState('')
  const [fechaEsperada, setFechaEsperada] = useState('')
  const [notas, setNotas] = useState('')
  const [buscar, setBuscar] = useState('')
  const [lineas, setLineas] = useState<LineaNueva[]>([])

  const resultados = useMemo(() => {
    const q = normalizar(buscar.trim())
    return q.length < 2 ? [] : productos.filter((p) => normalizar(`${p.producto} ${p.detalle}`).includes(q)).slice(0, 8)
  }, [buscar, productos])
  const total = lineas.reduce((s, l) => s + l.cantidad * Number(l.costo || 0), 0)
  const cambiar = (i: number, c: Partial<LineaNueva>) => setLineas(lineas.map((l, j) => (j === i ? { ...l, ...c } : l)))

  const guardar = useMutation({
    mutationFn: async () => {
      const { data: pe, error } = await supabase.from('pedidos_proveedor').insert({
        proveedor_id: Number(proveedor), canal, condicion_pago: condicion,
        fecha_pago_acordada: fechaPago || null, fecha_esperada: fechaEsperada || null, notas: notas || null,
      }).select('id').single()
      if (error) throw error
      const items = lineas.map((l) => ({
        pedido_id: pe.id, variante_id: l.variante?.id ?? null, descripcion_libre: l.variante ? null : l.descripcion.trim(),
        cantidad_pedida: l.cantidad, costo_unitario: l.costo === '' ? null : Number(l.costo),
      }))
      const r = await supabase.from('pedido_items').insert(items)
      if (r.error) throw r.error
      return pe.id as number
    },
    onSuccess: (id) => navegar(`/proveedores/pedidos/${id}`),
  })
  const valido = proveedor && lineas.length > 0 && lineas.every((l) => l.cantidad > 0 && (l.variante || l.descripcion.trim()))

  return (
    <div className="flex flex-col gap-4">
      <Link to="/proveedores" className="text-sm font-bold text-verde">← Proveedores</Link>
      <h1 className="titulo">Nuevo pedido</h1>
      <section className="tarjeta grid gap-3 sm:grid-cols-3">
        <label className="etiqueta sm:col-span-3">Proveedor
          <select className="campo mt-1 font-normal" value={proveedor} onChange={(e) => setProveedor(e.target.value)}>
            <option value="">Elegir…</option>
            {proveedores.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
          </select>
        </label>
        <label className="etiqueta">Pedido por
          <select className="campo mt-1 font-normal" value={canal} onChange={(e) => setCanal(e.target.value)}>
            {Object.entries(CANALES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="etiqueta">Pago
          <select className="campo mt-1 font-normal" value={condicion} onChange={(e) => setCondicion(e.target.value as 'credito' | 'contado')}>
            <option value="credito">A crédito</option><option value="contado">Al contado</option>
          </select>
        </label>
        <label className="etiqueta">{condicion === 'credito' ? 'Pagar hasta' : 'Llega aprox.'}
          <input type="date" className="campo mt-1 font-normal" value={condicion === 'credito' ? fechaPago : fechaEsperada}
            onChange={(e) => (condicion === 'credito' ? setFechaPago(e.target.value) : setFechaEsperada(e.target.value))} />
        </label>
        <input className="campo sm:col-span-3" placeholder="Notas" value={notas} onChange={(e) => setNotas(e.target.value)} />
      </section>

      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">Productos</h2>
        <div className="flex gap-2">
          <input className="campo" placeholder="Buscar producto del catálogo…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
          <button type="button" className="btn-borde shrink-0" onClick={() => setLineas([...lineas, { descripcion: '', cantidad: 1, costo: '' }])}>+ Producto nuevo</button>
        </div>
        {resultados.length > 0 && (
          <ul className="mt-2 divide-y divide-arena rounded-xl ring-1 ring-arena">
            {resultados.map((p) => (
              <li key={p.id}><button type="button" className="w-full px-3 py-2 text-left hover:bg-crema"
                onClick={() => { setBuscar(''); if (!lineas.some((l) => l.variante?.id === p.id)) setLineas([...lineas, { variante: p, descripcion: '', cantidad: 1, costo: '' }]) }}>
                <b className="text-verde">{p.producto}</b> <span className="text-sm">{p.detalle} · hay {p.disponible}</span></button></li>
            ))}
          </ul>
        )}
        <ul className="mt-3 flex flex-col gap-2">
          {lineas.map((l, i) => (
            <li key={i} className="grid items-end gap-2 rounded-xl bg-crema p-3 sm:grid-cols-[1fr_6rem_8rem_auto]">
              {l.variante ? <p><b className="text-verde">{l.variante.producto}</b><span className="block text-sm">{l.variante.detalle}</span></p>
                : <input className="campo" placeholder="Descripción (producto que aún no está en el catálogo)" value={l.descripcion} onChange={(e) => cambiar(i, { descripcion: e.target.value })} />}
              <label className="text-sm">Cantidad<input type="number" min={1} className="campo mt-1" value={l.cantidad} onChange={(e) => cambiar(i, { cantidad: Math.max(1, Number(e.target.value) || 1) })} /></label>
              <label className="text-sm">Costo c/u (Bs)<input type="number" min={0} className="campo mt-1" value={l.costo} onChange={(e) => cambiar(i, { costo: e.target.value })} /></label>
              <button type="button" className="pb-3 text-sm font-bold text-terracota" onClick={() => setLineas(lineas.filter((_, j) => j !== i))}>Quitar</button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-right text-xl font-black text-verde">Total {formatoBs(total)}</p>
      </section>
      {guardar.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <button className="btn-principal self-end" disabled={!valido || guardar.isPending} onClick={() => guardar.mutate()}>Guardar pedido</button>
    </div>
  )
}

type Item = { id: number; cantidad_pedida: number; costo_unitario: number | null; descripcion_libre: string | null; variante_id: number | null; nombre: string; lleva_serie: boolean; aceptado: number }
type Recibo = { recibida: string; aceptada: string; motivo: 'danado' | 'distinto'; series: string; observacion: string }

export function PedidoDetalle() {
  const { id } = useParams()
  const pedidoId = Number(id)
  const { perfil } = useAuth()
  const esDuena = perfil?.rol === 'propietario'
  const qc = useQueryClient()
  const refrescar = () => { qc.invalidateQueries({ queryKey: ['pedido', pedidoId] }); qc.invalidateQueries({ queryKey: ['pedidos'] }); qc.invalidateQueries({ queryKey: ['reclamos'] }); qc.invalidateQueries({ queryKey: ['stock'] }); qc.invalidateQueries({ queryKey: ['productos-venta'] }) }

  const { data } = useQuery({
    queryKey: ['pedido', pedidoId],
    queryFn: async () => {
      const [pe, it, rec, pagos] = await Promise.all([
        supabase.from('pedidos_proveedor').select('id, numero, estado, canal, condicion_pago, total, fecha_pago_acordada, fecha_esperada, notas, creado_en, proveedores(nombre, telefono)').eq('id', pedidoId).single(),
        supabase.from('pedido_items').select('id, cantidad_pedida, costo_unitario, descripcion_libre, variante_id, variantes(color, medida, productos(nombre, lleva_serie))').eq('pedido_id', pedidoId).order('id'),
        supabase.from('recepcion_items').select('pedido_item_id, cantidad_aceptada, recepciones!inner(pedido_id)').eq('recepciones.pedido_id', pedidoId),
        supabase.from('pagos_proveedor').select('id, monto, medio_pago, fecha').eq('pedido_id', pedidoId).order('fecha'),
      ])
      if (pe.error) throw pe.error
      const aceptado = new Map<number, number>()
      for (const r of (rec.data ?? []) as any[]) aceptado.set(r.pedido_item_id, (aceptado.get(r.pedido_item_id) ?? 0) + r.cantidad_aceptada)
      const items: Item[] = ((it.data ?? []) as any[]).map((x) => ({
        ...x,
        nombre: x.variantes ? [x.variantes.productos?.nombre, x.variantes.color, x.variantes.medida].filter(Boolean).join(' · ') : x.descripcion_libre,
        lleva_serie: !!x.variantes?.productos?.lleva_serie,
        aceptado: aceptado.get(x.id) ?? 0,
      }))
      return { pe: pe.data as any, items, pagos: (pagos.data ?? []) as any[] }
    },
  })

  const actualizar = useMutation({
    mutationFn: async (cambios: Record<string, unknown>) => {
      const { error } = await supabase.from('pedidos_proveedor').update(cambios).eq('id', pedidoId)
      if (error) throw error
    },
    onSuccess: refrescar,
  })
  // Cierra con faltantes y deja como deuda solo lo que se aceptó (migración 1000)
  const cerrarFaltantes = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('cerrar_pedido_con_faltantes', { p_pedido_id: pedidoId })
      if (error) throw error
      return data as { total_anterior: number; total: number; saldo_a_favor: number }
    },
    onSuccess: refrescar,
  })
  const quitarItem = useMutation({
    mutationFn: async (itemId: number) => { const { error } = await supabase.from('pedido_items').delete().eq('id', itemId); if (error) throw error },
    onSuccess: refrescar,
  })

  if (!data) return <p>Cargando…</p>
  const { pe, items, pagos } = data
  const est = ESTADO_PEDIDO[pe.estado]
  const puedeRecibir = ['borrador', 'enviado', 'recibido_parcial'].includes(pe.estado)
  const pagado = pagos.reduce((s, p) => s + Number(p.monto), 0)

  return (
    <div className="flex flex-col gap-4">
      <Link to="/proveedores" className="text-sm font-bold text-verde">← Proveedores</Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titulo">Pedido N° {pe.numero} <span className={`${est.clase} align-middle`}>{est.texto}</span></h1>
          <p>{pe.proveedores?.nombre}{pe.proveedores?.telefono && ` · ${pe.proveedores.telefono}`} · {formatoFecha(pe.creado_en)}{pe.canal && ` · ${CANALES[pe.canal]}`}</p>
          <p className="text-sm">{pe.condicion_pago === 'credito' ? `A crédito${pe.fecha_pago_acordada ? `, pagar hasta ${formatoFecha(pe.fecha_pago_acordada + 'T12:00:00')}` : ''}` : 'Al contado'}{pe.notas && ` · ${pe.notas}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {pe.estado === 'borrador' && <button className="btn-secundario" onClick={() => actualizar.mutate({ estado: 'enviado', enviado_en: new Date().toISOString(), fecha_pedido: hoyISO() })}>Marcar como enviado</button>}
          {pe.estado === 'recibido_parcial' && <button className="btn-borde" disabled={cerrarFaltantes.isPending} onClick={() => window.confirm('¿Cerrar el pedido aunque falten productos? La deuda con el proveedor quedará solo por lo que llegó en buen estado.') && cerrarFaltantes.mutate()}>Cerrar con faltantes</button>}
          {['borrador', 'enviado'].includes(pe.estado) && <button className="btn-borde" onClick={() => window.confirm('¿Cancelar este pedido?') && actualizar.mutate({ estado: 'cancelado' })}>Cancelar pedido</button>}
        </div>
      </div>
      {actualizar.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(actualizar.error)}</p>}
      {cerrarFaltantes.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(cerrarFaltantes.error)}</p>}
      {cerrarFaltantes.data && (
        <p className="rounded-xl bg-neblina px-3 py-2 text-sm font-bold text-verde">
          Pedido cerrado. Total ajustado de {formatoBs(cerrarFaltantes.data.total_anterior)} a {formatoBs(cerrarFaltantes.data.total)}.
          {Number(cerrarFaltantes.data.saldo_a_favor) > 0 && ` Ya se pagó de más: el proveedor nos debe ${formatoBs(cerrarFaltantes.data.saldo_a_favor)}.`}
        </p>
      )}

      <section className="overflow-x-auto rounded-2xl bg-white ring-1 ring-arena">
        <table className="w-full text-sm">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">Producto</th><th className="p-2">Pedido</th><th className="p-2">Recibido</th><th className="p-2 text-right">Costo c/u</th><th className="p-2 text-right">Subtotal</th><th /></tr></thead>
          <tbody className="divide-y divide-arena">
            {items.map((i) => (
              <tr key={i.id}>
                <td className="p-2 font-bold text-verde">{i.nombre}</td><td className="p-2 text-center">{i.cantidad_pedida}</td>
                <td className={`p-2 text-center font-bold ${i.aceptado < i.cantidad_pedida ? 'text-terracota' : 'text-verde'}`}>{i.aceptado}</td>
                <td className="p-2 text-right">{i.costo_unitario == null ? '—' : formatoBs(i.costo_unitario)}</td>
                <td className="p-2 text-right">{formatoBs(i.cantidad_pedida * Number(i.costo_unitario ?? 0))}</td>
                <td className="p-2 text-right">{pe.estado === 'borrador' && <button className="text-xs font-bold text-terracota" onClick={() => quitarItem.mutate(i.id)}>Quitar</button>}</td>
              </tr>
            ))}
          </tbody>
          <tfoot><tr><td colSpan={4} className="p-2 text-right font-extrabold">Total</td><td className="p-2 text-right font-black">{formatoBs(pe.total)}</td><td /></tr></tfoot>
        </table>
      </section>

      {puedeRecibir && <Recibir pedidoId={pedidoId} items={items} onListo={refrescar} />}

      <section>
        <h2 className="mb-2 font-extrabold text-verde">Reclamos</h2>
        <Reclamos pedidoId={pedidoId} />
      </section>

      {esDuena && pe.estado !== 'borrador' && pe.estado !== 'cancelado' && <PagosProveedor pedidoId={pedidoId} total={Number(pe.total)} pagado={pagado} pagos={pagos} onListo={refrescar} />}
    </div>
  )
}

/** Recepción con conteo: si no cuadra con lo pedido, se exige recontar antes de guardar (RN-62). */
function Recibir({ pedidoId, items, onListo }: { pedidoId: number; items: Item[]; onListo: () => void }) {
  const pendientes = items.filter((i) => i.aceptado < i.cantidad_pedida)
  const [abierto, setAbierto] = useState(false)
  const [r, setR] = useState<Record<number, Recibo>>({})
  const [recontado, setRecontado] = useState(false)
  const [resultado, setResultado] = useState<{ reclamos: number } | null>(null)
  const fila = (i: Item): Recibo => r[i.id] ?? { recibida: '', aceptada: '', motivo: 'danado', series: '', observacion: '' }
  const set = (i: Item, c: Partial<Recibo>) => { setRecontado(false); setR({ ...r, [i.id]: { ...fila(i), ...c } }) }

  const lineas = pendientes.map((i) => {
    const f = fila(i)
    const recibida = f.recibida === '' ? 0 : Number(f.recibida)
    const aceptada = f.aceptada === '' ? recibida : Math.min(Number(f.aceptada), recibida)
    const series = f.series.split(/\n|,/).map((s) => s.trim()).filter(Boolean)
    return { i, f, recibida, aceptada, series, falta: i.cantidad_pedida - i.aceptado }
  })
  const noCuadra = lineas.filter((l) => l.recibida !== l.falta)
  const faltanSeries = lineas.filter((l) => l.i.lleva_serie && l.aceptada > 0 && l.series.length !== l.aceptada)

  const guardar = useMutation({
    mutationFn: async () => {
      const p = {
        pedido_id: pedidoId,
        items: lineas.map((l) => ({
          pedido_item_id: l.i.id, cantidad_recibida: l.recibida, cantidad_aceptada: l.aceptada,
          resultado: l.aceptada < l.recibida && l.recibida <= l.falta && l.recibida === l.falta ? l.f.motivo : undefined,
          observacion: l.f.observacion || undefined, series: l.i.lleva_serie ? l.series : undefined,
        })),
      }
      const { data, error } = await supabase.rpc('recibir_pedido', { p })
      if (error) throw error
      return data as { reclamos: number }
    },
    onSuccess: (d) => { setResultado(d); setAbierto(false); setR({}); setRecontado(false); onListo() },
  })

  if (!pendientes.length) return null
  if (!abierto) {
    return (
      <div>
        {resultado && <p className="mb-2 rounded-xl bg-neblina px-3 py-2 font-bold text-verde">Mercadería registrada en el stock.{resultado.reclamos > 0 && ` Se abrieron ${resultado.reclamos} reclamo(s) por diferencias.`}</p>}
        <button className="btn-principal" onClick={() => setAbierto(true)}>Recibir mercadería</button>
      </div>
    )
  }
  return (
    <section className="tarjeta">
      <h2 className="mb-1 font-extrabold text-verde">Recibir mercadería</h2>
      <p className="mb-3 text-sm">Cuenta lo que llegó. Las unidades rechazadas (dañadas o distintas) no entran al stock y abren un reclamo.</p>
      <ul className="flex flex-col gap-3">
        {lineas.map(({ i, f, recibida, aceptada, falta }) => (
          <li key={i.id} className="rounded-xl bg-crema p-3">
            <p className="font-extrabold text-verde">{i.nombre} <span className="font-normal text-cafe">· faltan llegar {falta}</span></p>
            <div className="mt-2 grid gap-2 sm:grid-cols-4">
              <label className="text-sm">Llegaron<input type="number" min={0} className="campo mt-1" value={f.recibida} onChange={(e) => set(i, { recibida: e.target.value })} /></label>
              <label className="text-sm">En buen estado<input type="number" min={0} max={recibida} className="campo mt-1" placeholder={String(recibida)} value={f.aceptada} onChange={(e) => set(i, { aceptada: e.target.value })} /></label>
              {aceptada < recibida && (
                <label className="text-sm">Las rechazadas están
                  <select className="campo mt-1" value={f.motivo} onChange={(e) => set(i, { motivo: e.target.value as Recibo['motivo'] })}><option value="danado">Dañadas</option><option value="distinto">Distintas a lo pedido</option></select>
                </label>
              )}
              <label className="text-sm">Observación<input className="campo mt-1" value={f.observacion} onChange={(e) => set(i, { observacion: e.target.value })} /></label>
            </div>
            {i.lleva_serie && aceptada > 0 && (
              <label className="mt-2 block text-sm">Números de serie (uno por línea, {aceptada})
                <textarea rows={Math.min(aceptada, 6)} className="campo mt-1 font-mono" value={f.series} onChange={(e) => set(i, { series: e.target.value })} />
              </label>
            )}
          </li>
        ))}
      </ul>
      {noCuadra.length > 0 && (
        <div className="mt-3 rounded-xl bg-[#FBEBC8] px-4 py-3 text-sm text-dorado-oscuro">
          <p className="font-bold">No cuadra con lo pedido: {noCuadra.map((l) => `${l.i.nombre} (llegaron ${l.recibida} de ${l.falta})`).join('; ')}.</p>
          <label className="mt-2 flex items-center gap-2 font-bold"><input type="checkbox" className="h-5 w-5 accent-terracota" checked={recontado} onChange={(e) => setRecontado(e.target.checked)} />Ya volví a contar y las cantidades son correctas</label>
        </div>
      )}
      {faltanSeries.length > 0 && <p className="mt-2 text-sm font-bold text-dorado-oscuro">Anota un número de serie por cada unidad en buen estado.</p>}
      {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <div className="mt-4 flex gap-3">
        <button className="btn-principal" disabled={guardar.isPending || (noCuadra.length > 0 && !recontado) || faltanSeries.length > 0} onClick={() => guardar.mutate()}>Guardar recepción</button>
        <button className="btn-borde" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </section>
  )
}

function PagosProveedor({ pedidoId, total, pagado, pagos, onListo }: { pedidoId: number; total: number; pagado: number; pagos: any[]; onListo: () => void }) {
  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const pagar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('registrar_pago_proveedor', { p_pedido_id: pedidoId, p_monto: Number(monto), p_medio_pago: medio })
      if (error) throw error
    },
    onSuccess: () => { setMonto(''); onListo() },
  })
  return (
    <section className="tarjeta">
      <h2 className="mb-1 font-extrabold text-verde">Pagos al proveedor</h2>
      <p>Total {formatoBs(total)} · Pagado {formatoBs(pagado)} · <b className="text-terracota">Debe {formatoBs(total - pagado)}</b></p>
      {total - pagado > 0 && (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <input type="number" min={1} className="campo" placeholder="Monto (Bs)" value={monto} onChange={(e) => setMonto(e.target.value)} />
          <select className="campo sm:w-44" value={medio} onChange={(e) => setMedio(e.target.value as MedioPago)}>
            {Object.entries(MEDIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <button className="btn-principal" disabled={!Number(monto) || pagar.isPending} onClick={() => pagar.mutate()}>Registrar pago</button>
        </div>
      )}
      {pagar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(pagar.error)}</p>}
      {pagos.length > 0 && (
        <ul className="mt-3 divide-y divide-arena text-sm">
          {pagos.map((p) => <li key={p.id} className="flex justify-between py-2"><span>{formatoFecha(p.fecha + 'T12:00:00')} · {MEDIOS[p.medio_pago as MedioPago]}</span><b>{formatoBs(p.monto)}</b></li>)}
        </ul>
      )}
    </section>
  )
}
