import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha, normalizar } from '../lib/format'
import {
  ESTADO_COBRANZA, MEDIOS, MODALIDADES, enlaceWhatsApp, mensajeError, primeraCuotaSugerida,
  type MedioPago, type Modalidad,
} from '../lib/datos'

type FilaCartera = {
  credito_id: number; numero_contrato: number; cliente_id: number; nombre: string; celular: string
  monto_total: number; pagado: number; saldo: number; cuotas_atrasadas: number
  proxima_cuota: string | null; fecha_limite: string | null; estado_cobranza: string
}
const ORDEN: Record<string, number> = { vencido: 0, con_atraso: 1, por_vencer: 2, al_dia: 3, pagado: 4 }
const fecha = (d: string | null) => (d ? formatoFecha(d + 'T12:00:00') : '—')

export default function Cobrar() {
  const [filtro, setFiltro] = useState<'todos' | 'atrasados' | 'por_vencer' | 'al_dia'>('todos')
  const [q, setQ] = useState('')
  const { data = [], isLoading } = useQuery({
    queryKey: ['cartera'],
    queryFn: async () => {
      const { data, error } = await supabase.from('v_cartera').select('*')
      if (error) throw error
      return (data as FilaCartera[]).sort((a, b) => ORDEN[a.estado_cobranza] - ORDEN[b.estado_cobranza] || (a.proxima_cuota ?? '').localeCompare(b.proxima_cuota ?? ''))
    },
  })
  const cuenta = (f: (r: FilaCartera) => boolean) => data.filter(f).length
  const esAtraso = (r: FilaCartera) => r.estado_cobranza === 'con_atraso' || r.estado_cobranza === 'vencido'
  const t = normalizar(q.trim())
  const filas = data.filter((r) =>
    (filtro === 'todos' || (filtro === 'atrasados' ? esAtraso(r) : r.estado_cobranza === filtro)) &&
    (!t || normalizar(`${r.nombre} ${r.celular} ${r.numero_contrato}`).includes(t)))

  const pestanas = [
    { k: 'todos', t: 'Todos', n: data.length },
    { k: 'atrasados', t: 'Atrasados', n: cuenta(esAtraso) },
    { k: 'por_vencer', t: 'Por vencer', n: cuenta((r) => r.estado_cobranza === 'por_vencer') },
    { k: 'al_dia', t: 'Al día', n: cuenta((r) => r.estado_cobranza === 'al_dia') },
  ] as const

  return (
    <div>
      <h1 className="titulo">Créditos</h1>
      <p className="text-cafe/70">Quién debe, cuánto y desde cuándo. Sin intereses por atraso.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {pestanas.map((p) => (
          <button key={p.k} onClick={() => setFiltro(p.k)}
            className={`rounded-full px-4 py-1.5 text-sm font-bold ring-1 ${filtro === p.k ? 'bg-verde text-white ring-verde' : 'bg-white ring-arena'}`}>
            {p.t} ({p.n})
          </button>
        ))}
      </div>
      <input className="campo mt-3" placeholder="Buscar cliente, celular o N° de contrato…" value={q} onChange={(e) => setQ(e.target.value)} />
      {isLoading && <p className="mt-4">Cargando…</p>}

      <div className="mt-4 hidden overflow-x-auto rounded-2xl bg-white ring-1 ring-arena md:block">
        <table className="w-full text-left">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest text-cafe/80">
            <tr><th className="p-3">Cliente</th><th className="p-3">Contrato</th><th className="p-3 text-right">Saldo</th><th className="p-3">Próxima cuota</th><th className="p-3">Estado</th></tr>
          </thead>
          <tbody className="divide-y divide-arena">
            {filas.map((r) => (
              <tr key={r.credito_id} className="hover:bg-crema">
                <td className="p-3"><Link to={`/cobrar/${r.credito_id}`} className="font-bold text-verde hover:underline">{r.nombre}</Link><span className="block text-sm">{r.celular}</span></td>
                <td className="p-3">N° {r.numero_contrato}</td>
                <td className="p-3 text-right font-bold">{formatoBs(r.saldo)}</td>
                <td className="p-3">{fecha(r.proxima_cuota)}</td>
                <td className="p-3"><Chip e={r.estado_cobranza} />{r.cuotas_atrasadas > 0 && <span className="ml-1 text-xs">{r.cuotas_atrasadas} cuota(s)</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 flex flex-col gap-3 md:hidden">
        {filas.map((r) => (
          <li key={r.credito_id}>
            <Link to={`/cobrar/${r.credito_id}`} className="tarjeta block">
              <div className="flex justify-between gap-2"><b className="text-verde">{r.nombre}</b><Chip e={r.estado_cobranza} /></div>
              <p className="mt-1 text-sm">Contrato N° {r.numero_contrato} · Próxima {fecha(r.proxima_cuota)}</p>
              <p className="mt-1 text-lg font-black">Saldo {formatoBs(r.saldo)}</p>
            </Link>
          </li>
        ))}
      </ul>
      {!isLoading && filas.length === 0 && <p className="mt-4 text-cafe/70">No hay créditos en esta lista.</p>}
    </div>
  )
}

function Chip({ e }: { e: string }) {
  const x = ESTADO_COBRANZA[e] ?? { texto: e, clase: 'chip-al-dia' }
  return <span className={x.clase}>{x.texto}</span>
}

export function CreditoDetalle() {
  const { id } = useParams()
  const creditoId = Number(id)
  const { perfil } = useAuth()
  const esDuena = perfil?.rol === 'propietario'
  const qc = useQueryClient()

  const { data } = useQuery({
    queryKey: ['credito', creditoId],
    queryFn: async () => {
      const [c, cuotas, pagos, cart] = await Promise.all([
        supabase.from('creditos').select('id, numero_contrato, monto_total, a_cuenta, estado, creado_en, venta_id, clientes(id, nombre, celular, ci), garantes(nombre, celular)').eq('id', creditoId).single(),
        supabase.from('v_cuotas').select('*').eq('credito_id', creditoId).order('numero'),
        supabase.from('pagos_credito').select('id, numero_recibo, monto, medio_pago, es_a_cuenta, fecha_pago, anulado, motivo_anulacion').eq('credito_id', creditoId).order('fecha_pago', { ascending: false }),
        supabase.from('v_cartera').select('saldo, estado_cobranza, pagado').eq('credito_id', creditoId).maybeSingle(),
      ])
      if (c.error) throw c.error
      return { c: c.data as any, cuotas: (cuotas.data ?? []) as any[], pagos: (pagos.data ?? []) as any[], cart: cart.data as any }
    },
  })

  const [monto, setMonto] = useState('')
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const [recibo, setRecibo] = useState<{ pago_id: number; numero_recibo: number; monto: number; saldo: number } | null>(null)
  const refrescar = () => { qc.invalidateQueries({ queryKey: ['credito', creditoId] }); qc.invalidateQueries({ queryKey: ['cartera'] }); qc.invalidateQueries({ queryKey: ['resumen-inicio'] }) }

  const abonar = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.rpc('registrar_pago', { p_credito_id: creditoId, p_monto: Number(monto), p_medio_pago: medio })
      if (error) throw error
      return data as { pago_id: number; numero_recibo: number; monto: number; saldo: number }
    },
    onSuccess: (r) => { setRecibo(r); setMonto(''); refrescar() },
  })
  const anular = useMutation({
    mutationFn: async ({ pago, motivo }: { pago: number; motivo: string }) => {
      const { error } = await supabase.rpc('anular_pago', { p_pago_id: pago, p_motivo: motivo })
      if (error) throw error
    },
    onSuccess: () => { setRecibo(null); refrescar() },
  })

  if (!data) return <p>Cargando…</p>
  const { c, cuotas, pagos, cart } = data
  const pendientes = cuotas.filter((q) => Number(q.pendiente) > 0)
  const proxima = pendientes[0]
  const atrasadas = cuotas.filter((q) => q.estado === 'atrasada')
  const deudaAtrasada = atrasadas.reduce((s, q) => s + Number(q.pendiente), 0)
  const recordatorio = `Hola ${c.clientes.nombre}, le saludamos de Lindo Hogar. ` + (atrasadas.length
    ? `Tiene ${atrasadas.length} cuota(s) atrasada(s) por ${formatoBs(deudaAtrasada)}. Le esperamos para ponerse al día. ¡Gracias!`
    : proxima ? `Le recordamos su cuota de ${formatoBs(proxima.pendiente)} que vence el ${fecha(proxima.fecha_vencimiento)}. ¡Gracias!` : 'Gracias por su pago.')

  return (
    <div>
      <Link to="/cobrar" className="text-sm font-bold text-verde">← Créditos</Link>
      <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="titulo">Contrato N° {c.numero_contrato}</h1>
          <p><Link to={`/clientes/${c.clientes.id}`} className="font-bold text-verde hover:underline">{c.clientes.nombre}</Link> · CI {c.clientes.ci} · {c.clientes.celular}</p>
          {c.garantes && <p className="text-sm">Garante: {c.garantes.nombre} · {c.garantes.celular}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link className="btn-borde" to={`/imprimir/contrato/${c.id}`}>Contrato (PDF)</Link>
          <a className="btn-secundario" href={enlaceWhatsApp(c.clientes.celular, recordatorio)} target="_blank" rel="noreferrer">Recordar por WhatsApp</a>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Cifra t="Total del crédito" v={formatoBs(c.monto_total)} />
        <Cifra t="Pagado" v={formatoBs(cart?.pagado ?? c.monto_total)} />
        <Cifra t="Saldo" v={formatoBs(cart?.saldo ?? 0)} fuerte />
        <div className="rounded-2xl bg-white p-4 ring-1 ring-arena"><p className="text-sm">Estado</p><div className="mt-2">{cart ? <Chip e={cart.estado_cobranza} /> : <span className="chip-al-dia capitalize">{c.estado}</span>}</div></div>
      </div>

      {c.estado === 'activo' && (
        <section className="tarjeta mt-4">
          <h2 className="mb-3 font-extrabold text-verde">Registrar abono</h2>
          {recibo && <p className="mb-3 rounded-xl bg-neblina px-3 py-2 font-bold text-verde">Recibo N° {recibo.numero_recibo} · {formatoBs(recibo.monto)} · Saldo {formatoBs(recibo.saldo)} · <Link className="underline" to={`/imprimir/recibo/credito/${recibo.pago_id}`}>Imprimir recibo</Link></p>}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <label className="etiqueta flex-1">Monto (Bs)
              <input type="number" min={1} className="campo mt-1 font-normal" placeholder={proxima ? String(Number(proxima.pendiente)) : ''} value={monto} onChange={(e) => setMonto(e.target.value)} />
            </label>
            <div className="flex gap-2">
              {(Object.keys(MEDIOS) as MedioPago[]).map((m) => (
                <button key={m} type="button" onClick={() => setMedio(m)}
                  className={`rounded-xl px-3 py-2.5 font-bold ring-1 ${medio === m ? 'bg-verde text-white ring-verde' : 'ring-arena'}`}>{MEDIOS[m]}</button>
              ))}
            </div>
            <button className="btn-principal" disabled={!Number(monto) || abonar.isPending} onClick={() => { setRecibo(null); abonar.mutate() }}>
              {abonar.isPending ? 'Guardando…' : 'Cobrar'}
            </button>
          </div>
          {proxima && <button type="button" className="mt-2 text-sm font-bold text-verde hover:underline" onClick={() => setMonto(String(Number(proxima.pendiente)))}>Cobrar cuota {proxima.numero}: {formatoBs(proxima.pendiente)}</button>}
          {abonar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(abonar.error)}</p>}
        </section>
      )}

      <h2 className="mt-6 mb-2 font-extrabold text-verde">Cuotas</h2>
      <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-arena">
        <table className="w-full text-sm">
          <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">N°</th><th className="p-2 text-left">Vence</th><th className="p-2 text-right">Monto</th><th className="p-2 text-right">Pagado</th><th className="p-2">Estado</th></tr></thead>
          <tbody className="divide-y divide-arena">
            {cuotas.map((q) => (
              <tr key={q.cuota_id}>
                <td className="p-2">{q.numero}</td><td className="p-2">{fecha(q.fecha_vencimiento)}</td>
                <td className="p-2 text-right">{formatoBs(q.monto)}</td><td className="p-2 text-right">{formatoBs(q.pagado)}</td>
                <td className="p-2 text-center"><span className={q.estado === 'pagada' ? 'chip-al-dia' : q.estado === 'atrasada' ? 'chip-atrasado' : 'chip-por-vencer'}>{q.estado === 'pagada' ? 'Pagada' : q.estado === 'atrasada' ? 'Atrasada' : Number(q.pagado) > 0 ? 'Pagada en parte' : 'Pendiente'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {esDuena && c.estado === 'activo' && pendientes.length > 0 && <MasPlazo creditoId={creditoId} saldo={pendientes.reduce((s, q) => s + Number(q.pendiente), 0)} onListo={refrescar} />}

      <h2 className="mt-6 mb-2 font-extrabold text-verde">Pagos</h2>
      <ul className="divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {pagos.map((p) => (
          <li key={p.id} className={`flex flex-wrap items-center justify-between gap-2 px-4 py-3 ${p.anulado ? 'opacity-50' : ''}`}>
            <span>Recibo N° {p.numero_recibo} · {formatoFecha(p.fecha_pago)} · {MEDIOS[p.medio_pago as MedioPago]}{p.es_a_cuenta && ' · A cuenta'}
              {p.anulado && <span className="block text-xs">Anulado: {p.motivo_anulacion}</span>}</span>
            <span className="flex items-center gap-3">
              <b className={p.anulado ? 'line-through' : ''}>{formatoBs(p.monto)}</b>
              <Link className="text-sm font-bold text-verde hover:underline" to={`/imprimir/recibo/credito/${p.id}`}>Recibo</Link>
              {esDuena && !p.anulado && (
                <button className="text-sm font-bold text-terracota" disabled={anular.isPending}
                  onClick={() => { const motivo = window.prompt('Motivo de la anulación'); if (motivo?.trim()) anular.mutate({ pago: p.id, motivo }) }}>Anular</button>
              )}
            </span>
          </li>
        ))}
      </ul>
      {anular.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(anular.error)}</p>}
    </div>
  )
}

function Cifra({ t, v, fuerte }: { t: string; v: string; fuerte?: boolean }) {
  return <div className="rounded-2xl bg-white p-4 ring-1 ring-arena"><p className="text-sm">{t}</p><p className={`mt-1 text-xl font-black ${fuerte ? 'text-terracota' : 'text-verde'}`}>{v}</p></div>
}

/** Dar más plazo: plan nuevo con el saldo pendiente, sin recargo (RN-28). Solo la dueña. */
function MasPlazo({ creditoId, saldo, onListo }: { creditoId: number; saldo: number; onListo: () => void }) {
  const [abierto, setAbierto] = useState(false)
  const [modalidad, setModalidad] = useState<Modalidad>('mensual')
  const [cuotas, setCuotas] = useState(3)
  const [primera, setPrimera] = useState(primeraCuotaSugerida('mensual'))
  const [motivo, setMotivo] = useState('')
  const guardar = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.rpc('dar_mas_plazo', { p_credito_id: creditoId, p_modalidad: modalidad, p_numero_cuotas: cuotas, p_fecha_primera: primera, p_motivo: motivo })
      if (error) throw error
    },
    onSuccess: () => { setAbierto(false); setMotivo(''); onListo() },
  })
  if (!abierto) return <button className="btn-borde mt-4" onClick={() => setAbierto(true)}>Dar más plazo</button>
  return (
    <section className="tarjeta mt-4">
      <h2 className="mb-1 font-extrabold text-verde">Dar más plazo</h2>
      <p className="mb-3 text-sm">El saldo pendiente de {formatoBs(saldo)} se reparte en cuotas nuevas, sin recargo.</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="etiqueta">Modalidad
          <select className="campo mt-1 font-normal" value={modalidad} onChange={(e) => { const m = e.target.value as Modalidad; setModalidad(m); setPrimera(primeraCuotaSugerida(m)) }}>
            {Object.entries(MODALIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="etiqueta">N° de cuotas
          <input type="number" min={1} className="campo mt-1 font-normal" value={cuotas} onChange={(e) => setCuotas(Math.max(1, Number(e.target.value) || 1))} />
        </label>
        <label className="etiqueta">Primera cuota
          <input type="date" className="campo mt-1 font-normal" value={primera} onChange={(e) => setPrimera(e.target.value)} />
        </label>
        <input className="campo sm:col-span-3" placeholder="Motivo (obligatorio)" value={motivo} onChange={(e) => setMotivo(e.target.value)} />
      </div>
      <p className="mt-2 text-sm">{cuotas} cuota(s) de aprox. {formatoBs(Math.trunc(saldo / cuotas))}</p>
      {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <div className="mt-3 flex gap-3">
        <button className="btn-principal" disabled={!motivo.trim() || guardar.isPending} onClick={() => guardar.mutate()}>Guardar plan nuevo</button>
        <button className="btn-borde" onClick={() => setAbierto(false)}>Cancelar</button>
      </div>
    </section>
  )
}
