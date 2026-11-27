import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha } from '../lib/format'
import { MEDIOS, enlaceWhatsApp, mensajeError, useConfig, type Cliente, type MedioPago, type ProductoVenta } from '../lib/datos'
import { BuscarCliente } from '../components/BuscarCliente'
import { ElegirProducto, ElegirSeries } from '../components/ElegirProducto'

type Fila = { id: number; numero: number; cliente_id: number; nombre: string; celular: string; total: number; saldo: number; fecha_limite: string; creado_en: string; estado: string; motivo_cancelacion: string | null }
const ESTADO: Record<string, { t: string; c: string }> = {
  activo: { t: 'Activo', c: 'chip-al-dia' }, vencido: { t: 'Vencido', c: 'chip-atrasado' },
  completado: { t: 'Completado', c: 'chip-al-dia' }, cancelado: { t: 'Cancelado', c: 'chip-atrasado' },
}
const fecha = (d: string) => formatoFecha(d + 'T12:00:00')

/** Apartados: separar productos con un adelanto (⚠ SUPUESTO N16: adelanto libre, 30 días, no se devuelve en dinero). */
export default function Apartados() {
  const [nuevo, setNuevo] = useState(false)
  const [ver, setVer] = useState<'vigentes' | 'todos'>('vigentes')
  const [abierto, setAbierto] = useState<number | null>(null)
  const [listo, setListo] = useState<{ venta_id: number; numero: number } | null>(null)
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['apartados'],
    queryFn: async () => {
      const { data, error } = await supabase.from('v_apartados').select('*').order('fecha_limite')
      if (error) throw error
      return data as Fila[]
    },
  })
  const filas = data.filter((a) => ver === 'todos' || a.estado === 'activo' || a.estado === 'vencido')
  const refrescar = () => ['apartados', 'stock', 'productos-venta', 'resumen-inicio', 'caja'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))

  if (nuevo) return <NuevoApartado onListo={(id) => { setNuevo(false); setAbierto(id); refrescar() }} onCancelar={() => setNuevo(false)} />

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Apartados</h1>
        <button className="btn-principal" onClick={() => setNuevo(true)}>+ Apartar producto</button>
      </div>
      <p className="text-cafe/70">El producto queda reservado hasta completar el pago. Al completarlo se convierte en venta al contado.</p>
      {listo && (
        <p className="mt-3 rounded-xl bg-neblina px-3 py-2 font-bold text-verde">
          Apartado completado: <Link className="underline" to={`/ventas/${listo.venta_id}`}>Venta N° {listo.numero}</Link> · <Link className="underline" to={`/imprimir/venta/${listo.venta_id}`}>Nota de venta</Link>
        </p>
      )}
      <div className="mt-4 flex gap-2">
        {(['vigentes', 'todos'] as const).map((k) => <button key={k} onClick={() => setVer(k)} className={`rounded-full px-4 py-1.5 text-sm font-bold ring-1 ${ver === k ? 'bg-verde text-white ring-verde' : 'bg-white ring-arena'}`}>{k === 'vigentes' ? 'Vigentes' : 'Todos'}</button>)}
      </div>
      {isLoading && <p className="mt-4">Cargando…</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {filas.map((a) => (
          <li key={a.id} className="tarjeta">
            <button className="flex w-full flex-wrap items-center justify-between gap-2 text-left" onClick={() => setAbierto(abierto === a.id ? null : a.id)}>
              <span><b className="text-verde">Apartado N° {a.numero}</b> · {a.nombre}<span className="block text-sm">Total {formatoBs(a.total)} · Vence {fecha(a.fecha_limite)}</span></span>
              <span className="flex items-center gap-2">{a.saldo > 0 && ['activo', 'vencido'].includes(a.estado) && <b className="text-terracota">Falta {formatoBs(a.saldo)}</b>}<span className={ESTADO[a.estado].c}>{ESTADO[a.estado].t}</span></span>
            </button>
            {abierto === a.id && <DetalleApartado a={a} onCambio={refrescar} onCompletado={(r) => { setAbierto(null); setListo(r) }} />}
          </li>
        ))}
        {!isLoading && filas.length === 0 && <li className="text-cafe/70">No hay apartados.</li>}
      </ul>
    </div>
  )
}

function DetalleApartado({ a, onCambio, onCompletado }: { a: Fila; onCambio: () => void; onCompletado: (r: { venta_id: number; numero: number }) => void }) {
  const { perfil } = useAuth()
  const puedeCancelar = perfil?.rol === 'propietario' || perfil?.rol === 'encargado'
  const vigente = a.estado === 'activo' || a.estado === 'vencido'
  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const [series, setSeries] = useState<Record<number, string[]>>({})
  const [aviso, setAviso] = useState('')
  const { data } = useQuery({
    queryKey: ['apartado', a.id],
    queryFn: async () => {
      const [it, pg] = await Promise.all([
        supabase.from('apartado_items').select('id, variante_id, cantidad, precio_unitario, variantes(color, medida, productos(nombre, lleva_serie))').eq('apartado_id', a.id),
        supabase.from('apartado_pagos').select('id, numero_recibo, monto, medio_pago, creado_en').eq('apartado_id', a.id).eq('anulado', false).order('creado_en'),
      ])
      return { items: (it.data ?? []) as any[], pagos: (pg.data ?? []) as any[] }
    },
  })
  const qc = useQueryClient()
  const fin = () => { qc.invalidateQueries({ queryKey: ['apartado', a.id] }); onCambio(); setMonto('') }
  const abonar = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.rpc('abonar_apartado', { p_apartado_id: a.id, p_monto: Number(monto), p_medio_pago: medio }); if (error) throw error; return data as any },
    onSuccess: (r) => { setAviso(`Recibo N° ${r.recibo} · falta ${formatoBs(r.saldo)}`); fin() },
  })
  const completar = useMutation({
    mutationFn: async () => { const { data, error } = await supabase.rpc('completar_apartado', { p_apartado_id: a.id, p_medio_pago: medio, p_series: series }); if (error) throw error; return data as any },
    onSuccess: (r) => { fin(); onCompletado({ venta_id: r.venta_id, numero: r.numero }) },
  })
  const cancelar = useMutation({
    mutationFn: async (motivo: string) => { const { error } = await supabase.rpc('cancelar_apartado', { p_apartado_id: a.id, p_motivo: motivo }); if (error) throw error },
    onSuccess: fin,
  })
  if (!data) return <p className="mt-3">Cargando…</p>
  const conSerie = data.items.filter((i) => i.variantes?.productos?.lleva_serie)
  const faltanSeries = conSerie.some((i) => (series[i.variante_id] ?? []).filter(Boolean).length !== i.cantidad)
  const error = abonar.error || completar.error || cancelar.error

  return (
    <div className="mt-3 border-t border-arena pt-3">
      <ul className="text-sm">
        {data.items.map((i) => <li key={i.id}>{i.cantidad} × {[i.variantes?.productos?.nombre, i.variantes?.color, i.variantes?.medida].filter(Boolean).join(' · ')} · {formatoBs(i.precio_unitario)}</li>)}
      </ul>
      <p className="mt-2 text-sm">Pagos: {data.pagos.map((p, k) => <span key={p.id}>{k > 0 && ' · '}{formatoBs(p.monto)} ({MEDIOS[p.medio_pago as MedioPago]}, {formatoFecha(p.creado_en)}) <Link className="font-bold text-verde underline" to={`/imprimir/recibo/apartado/${p.id}`}>recibo</Link></span>)}</p>
      {a.motivo_cancelacion && <p className="text-sm">Cancelado: {a.motivo_cancelacion}</p>}
      {aviso && <p className="mt-2 rounded-xl bg-neblina px-3 py-2 text-sm font-bold text-verde">{aviso}</p>}

      {vigente && (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {(Object.keys(MEDIOS) as MedioPago[]).map((m) => <button key={m} type="button" onClick={() => setMedio(m)} className={`rounded-xl px-3 py-2 text-sm font-bold ring-1 ${medio === m ? 'bg-verde text-white ring-verde' : 'ring-arena'}`}>{MEDIOS[m]}</button>)}
          </div>
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <input type="number" min={1} className="campo" placeholder="Abono (Bs)" value={monto} onChange={(e) => setMonto(e.target.value)} />
            <button className="btn-secundario shrink-0" disabled={!Number(monto) || abonar.isPending} onClick={() => abonar.mutate()}>Registrar abono</button>
          </div>
          {conSerie.map((i) => (
            <div key={i.id} className="mt-3 text-sm">N° de serie de {i.variantes?.productos?.nombre}:
              <ElegirSeries varianteId={i.variante_id} cantidad={i.cantidad} valor={series[i.variante_id] ?? []} onCambio={(s) => setSeries({ ...series, [i.variante_id]: s })} />
            </div>
          ))}
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn-principal" disabled={faltanSeries || completar.isPending} onClick={() => window.confirm(`Cobrar ${formatoBs(a.saldo)} y entregar el producto?`) && completar.mutate()}>
              Completar y entregar{a.saldo > 0 ? ` (cobrar ${formatoBs(a.saldo)})` : ''}
            </button>
            <a className="btn-borde" target="_blank" rel="noreferrer" href={enlaceWhatsApp(a.celular, `Hola ${a.nombre}, le saludamos de Lindo Hogar. Su apartado N° ${a.numero} vence el ${fecha(a.fecha_limite)}; le falta ${formatoBs(a.saldo)}. ¡Le esperamos!`)}>Recordar por WhatsApp</a>
            {puedeCancelar && <button className="btn-borde" disabled={cancelar.isPending} onClick={() => { const m = window.prompt('Motivo de la cancelación (el adelanto no se devuelve en dinero)'); if (m?.trim()) cancelar.mutate(m) }}>Cancelar apartado</button>}
          </div>
        </>
      )}
      {error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(error)}</p>}
    </div>
  )
}

function NuevoApartado({ onListo, onCancelar }: { onListo: (id: number) => void; onCancelar: () => void }) {
  const { perfil } = useAuth()
  const { data: cfg } = useConfig()
  const rebajaFija = Number(cfg?.rebaja_fija_bs ?? 50)
  const rebajaMax = Number(cfg?.rebaja_maxima_bs ?? 100)
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [lineas, setLineas] = useState<{ p: ProductoVenta; cantidad: number; rebaja: number }[]>([])
  const [adelanto, setAdelanto] = useState('')
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const total = lineas.reduce((s, l) => s + (l.p.precio_contado - l.rebaja) * l.cantidad, 0)
  const guardar = useMutation({
    mutationFn: async () => {
      const p = { cliente_id: cliente!.id, adelanto: Number(adelanto), medio_pago: medio, items: lineas.map((l) => ({ variante_id: l.p.id, cantidad: l.cantidad, precio_unitario: l.p.precio_contado - l.rebaja })) }
      const { data, error } = await supabase.rpc('crear_apartado', { p })
      if (error) throw error
      return data as { apartado_id: number }
    },
    onSuccess: (r) => onListo(r.apartado_id),
  })
  const problemas: string[] = []
  if (!cliente) problemas.push('Elige el cliente.')
  if (!lineas.length) problemas.push('Agrega al menos un producto.')
  if (!(Number(adelanto) > 0)) problemas.push('Escribe el adelanto.')
  if (lineas.length && Number(adelanto) >= total) problemas.push('Si paga todo, registra una venta al contado.')
  if (perfil?.rol !== 'propietario' && lineas.some((l) => l.rebaja > rebajaFija)) problemas.push(`Una rebaja mayor a Bs ${rebajaFija} la registra la dueña.`)

  return (
    <div className="flex flex-col gap-4">
      <h1 className="titulo">Apartar producto</h1>
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">Cliente</h2>
        {cliente ? <p className="flex justify-between rounded-xl bg-neblina px-3 py-2"><span><b>{cliente.nombre}</b> · {cliente.celular}</span><button className="text-sm font-bold text-terracota" onClick={() => setCliente(null)}>Cambiar</button></p> : <BuscarCliente onElegir={setCliente} />}
      </section>
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">Productos (precio al contado)</h2>
        <ElegirProducto onElegir={(p) => !lineas.some((l) => l.p.id === p.id) && setLineas([...lineas, { p, cantidad: 1, rebaja: 0 }])} />
        <ul className="mt-3 flex flex-col gap-2">
          {lineas.map((l, i) => (
            <li key={l.p.id} className="grid items-end gap-2 rounded-xl bg-crema p-3 sm:grid-cols-[1fr_6rem_7rem_auto]">
              <p><b className="text-verde">{l.p.producto}</b><span className="block text-sm">{l.p.detalle} · {formatoBs(l.p.precio_contado - l.rebaja)}</span></p>
              <label className="text-sm">Cantidad<input type="number" min={1} max={l.p.disponible} className="campo mt-1" value={l.cantidad} onChange={(e) => setLineas(lineas.map((x, j) => j === i ? { ...x, cantidad: Math.max(1, Math.min(l.p.disponible, Number(e.target.value) || 1)) } : x))} /></label>
              <label className="text-sm">Rebaja (Bs)<input type="number" min={0} max={rebajaMax} className="campo mt-1" value={l.rebaja} onChange={(e) => setLineas(lineas.map((x, j) => j === i ? { ...x, rebaja: Math.max(0, Math.min(rebajaMax, Number(e.target.value) || 0)) } : x))} /></label>
              <button type="button" className="pb-3 text-sm font-bold text-terracota" onClick={() => setLineas(lineas.filter((_, j) => j !== i))}>Quitar</button>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-right text-xl font-black text-verde">Total {formatoBs(total)}</p>
      </section>
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">Adelanto</h2>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input type="number" min={1} className="campo" placeholder="Adelanto (Bs)" value={adelanto} onChange={(e) => setAdelanto(e.target.value)} />
          <div className="flex gap-2">{(Object.keys(MEDIOS) as MedioPago[]).map((m) => <button key={m} type="button" onClick={() => setMedio(m)} className={`rounded-xl px-3 py-2 font-bold ring-1 ${medio === m ? 'bg-verde text-white ring-verde' : 'ring-arena'}`}>{MEDIOS[m]}</button>)}</div>
        </div>
        <p className="mt-2 text-sm">Queda reservado {cfg?.dias_apartado ?? 30} días. Si se cancela, el adelanto no se devuelve en dinero.</p>
        {problemas.length > 0 && <ul className="mt-3 list-inside list-disc rounded-xl bg-[#FBEBC8] px-4 py-2 text-sm font-bold text-dorado-oscuro">{problemas.map((p) => <li key={p}>{p}</li>)}</ul>}
        {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
        <div className="mt-3 flex gap-3">
          <button className="btn-principal" disabled={problemas.length > 0 || guardar.isPending} onClick={() => guardar.mutate()}>Apartar</button>
          <button className="btn-borde" onClick={onCancelar}>Cancelar</button>
        </div>
      </section>
    </div>
  )
}
