import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha } from '../lib/format'
import { CANALES, ESTADO_PEDIDO, ESTADO_RECLAMO, TIPO_RECLAMO, mensajeError, useProveedores } from '../lib/datos'

type Pestana = 'pedidos' | 'proveedores' | 'reclamos' | 'deudas'

export default function Proveedores() {
  const { perfil } = useAuth()
  const esDuena = perfil?.rol === 'propietario'
  const [p, setP] = useState<Pestana>('pedidos')
  const pestanas: [Pestana, string][] = [['pedidos', 'Pedidos'], ['reclamos', 'Reclamos'], ['proveedores', 'Proveedores'], ...(esDuena ? [['deudas', 'Deudas']] as [Pestana, string][] : [])]
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Proveedores</h1>
        <Link to="/proveedores/pedidos/nuevo" className="btn-principal">+ Nuevo pedido</Link>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {pestanas.map(([k, t]) => (
          <button key={k} onClick={() => setP(k)} className={`rounded-full px-4 py-1.5 text-sm font-bold ring-1 ${p === k ? 'bg-verde text-white ring-verde' : 'bg-white ring-arena'}`}>{t}</button>
        ))}
      </div>
      <div className="mt-4">
        {p === 'pedidos' && <Pedidos />}
        {p === 'reclamos' && <Reclamos />}
        {p === 'proveedores' && <ListaProveedores />}
        {p === 'deudas' && <Deudas />}
      </div>
    </div>
  )
}

function Pedidos() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['pedidos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('pedidos_proveedor')
        .select('id, numero, estado, total, canal, condicion_pago, fecha_pedido, creado_en, proveedores(nombre)').order('creado_en', { ascending: false }).limit(100)
      if (error) throw error
      return data as any[]
    },
  })
  if (isLoading) return <p>Cargando…</p>
  return (
    <ul className="divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
      {data.map((x) => (
        <li key={x.id}>
          <Link to={`/proveedores/pedidos/${x.id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-crema">
            <span><b className="text-verde">Pedido N° {x.numero}</b> · {x.proveedores?.nombre}<span className="block text-sm">{formatoFecha(x.creado_en)}{x.canal && ` · ${CANALES[x.canal]}`} · {x.condicion_pago === 'credito' ? 'A crédito' : 'Al contado'}</span></span>
            <span className="flex items-center gap-2"><b>{formatoBs(x.total)}</b><span className={ESTADO_PEDIDO[x.estado].clase}>{ESTADO_PEDIDO[x.estado].texto}</span></span>
          </Link>
        </li>
      ))}
      {data.length === 0 && <li className="px-4 py-3">Todavía no hay pedidos.</li>}
    </ul>
  )
}

export function Reclamos({ pedidoId }: { pedidoId?: number }) {
  const qc = useQueryClient()
  const { data = [] } = useQuery({
    queryKey: ['reclamos', pedidoId ?? 'todos'],
    queryFn: async () => {
      let q = supabase.from('reclamos_proveedor').select('id, tipo, cantidad, estado, resolucion, abierto_en, pedido_id, proveedores(nombre), pedidos_proveedor(numero)').order('abierto_en', { ascending: false })
      q = pedidoId ? q.eq('pedido_id', pedidoId) : q.in('estado', ['abierto', 'reclamado'])
      const { data, error } = await q
      if (error) throw error
      return data as any[]
    },
  })
  const cambiar = useMutation({
    mutationFn: async ({ id, estado, resolucion }: { id: number; estado: string; resolucion?: string }) => {
      const cerrado = !['abierto', 'reclamado'].includes(estado)
      const { error } = await supabase.from('reclamos_proveedor').update({ estado, resolucion, cerrado_en: cerrado ? new Date().toISOString() : null }).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['reclamos'] }),
  })
  if (!data.length) return <p className="text-cafe/70">{pedidoId ? 'Sin reclamos en este pedido.' : 'No hay reclamos pendientes.'}</p>
  return (
    <ul className="flex flex-col gap-3">
      <li className="text-sm text-cafe/70">
        Si el proveedor cambia el producto, cuando llegue regístralo con «Recibir mercadería» para que entre al stock.
        Si no lo repone, cierra el pedido con «Cerrar con faltantes» y la deuda queda solo por lo que llegó bien.
      </li>
      {data.map((r) => (
        <li key={r.id} className="tarjeta">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="font-extrabold text-verde">{TIPO_RECLAMO[r.tipo]} · {r.cantidad} unidad(es)</p>
              <p className="text-sm">{r.proveedores?.nombre}{r.pedidos_proveedor && <> · <Link className="underline" to={`/proveedores/pedidos/${r.pedido_id}`}>Pedido N° {r.pedidos_proveedor.numero}</Link></>} · {formatoFecha(r.abierto_en)}</p>
              {r.resolucion && <p className="text-sm">Resolución: {r.resolucion}</p>}
            </div>
            <select className="campo w-auto" value={r.estado} disabled={cambiar.isPending}
              onChange={(e) => { const estado = e.target.value; const resolucion = ['abierto', 'reclamado'].includes(estado) ? r.resolucion : (window.prompt('¿Cómo se resolvió?', r.resolucion ?? '') ?? r.resolucion); cambiar.mutate({ id: r.id, estado, resolucion }) }}>
              {Object.entries(ESTADO_RECLAMO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
        </li>
      ))}
      {cambiar.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(cambiar.error)}</p>}
    </ul>
  )
}

function ListaProveedores() {
  const qc = useQueryClient()
  const { data = [] } = useProveedores()
  const [f, setF] = useState({ nombre: '', contacto: '', telefono: '', nit: '', direccion: '' })
  const [abierto, setAbierto] = useState(false)
  const crear = useMutation({
    mutationFn: async () => {
      const datos = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim() || null]))
      const { error } = await supabase.from('proveedores').insert(datos)
      if (error) throw error
    },
    onSuccess: () => { setAbierto(false); setF({ nombre: '', contacto: '', telefono: '', nit: '', direccion: '' }); qc.invalidateQueries({ queryKey: ['proveedores'] }) },
  })
  const enviar = (e: FormEvent) => { e.preventDefault(); crear.mutate() }
  return (
    <div>
      {abierto ? (
        <form onSubmit={enviar} className="tarjeta mb-4 grid gap-3 sm:grid-cols-2">
          <input className="campo" required placeholder="Nombre *" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          <input className="campo" placeholder="Persona de contacto" value={f.contacto} onChange={(e) => setF({ ...f, contacto: e.target.value })} />
          <input className="campo" placeholder="Teléfono / WhatsApp" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} />
          <input className="campo" placeholder="NIT" value={f.nit} onChange={(e) => setF({ ...f, nit: e.target.value })} />
          <input className="campo sm:col-span-2" placeholder="Dirección / ciudad" value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} />
          {crear.error && <p className="text-sm font-bold text-[#A3262A] sm:col-span-2">{mensajeError(crear.error)}</p>}
          <div className="flex gap-3"><button className="btn-principal" disabled={crear.isPending}>Guardar</button><button type="button" className="btn-borde" onClick={() => setAbierto(false)}>Cancelar</button></div>
        </form>
      ) : <button className="btn-borde mb-4" onClick={() => setAbierto(true)}>+ Nuevo proveedor</button>}
      <ul className="divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {data.map((p) => (
          <li key={p.id} className="px-4 py-3"><b className="text-verde">{p.nombre}</b><span className="block text-sm">{[p.contacto, p.telefono, p.nit && `NIT ${p.nit}`, p.direccion].filter(Boolean).join(' · ')}</span></li>
        ))}
      </ul>
    </div>
  )
}

function Deudas() {
  const { data = [] } = useQuery({
    queryKey: ['deudas-proveedores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('v_deuda_proveedores').select('*').order('fecha_pago_acordada', { nullsFirst: false })
      if (error) throw error
      return data as any[]
    },
  })
  const total = data.reduce((s, d) => s + Number(d.saldo), 0)
  return (
    <div>
      <p className="mb-3 text-xl font-black text-terracota">Deuda total: {formatoBs(total)}</p>
      <ul className="divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {data.map((d) => (
          <li key={d.pedido_id}>
            <Link to={`/proveedores/pedidos/${d.pedido_id}`} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 hover:bg-crema">
              <span><b className="text-verde">{d.proveedor}</b> · Pedido N° {d.numero}<span className="block text-sm">Total {formatoBs(d.total)} · Pagado {formatoBs(d.pagado)}{d.fecha_pago_acordada && ` · Pagar hasta ${formatoFecha(d.fecha_pago_acordada + 'T12:00:00')}`}</span></span>
              <b className="text-terracota">{formatoBs(d.saldo)}</b>
            </Link>
          </li>
        ))}
        {data.length === 0 && <li className="px-4 py-3">No hay deudas con proveedores.</li>}
      </ul>
    </div>
  )
}
