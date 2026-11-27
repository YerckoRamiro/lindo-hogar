import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha, normalizar } from '../lib/format'
import { COLUMNAS_CLIENTE, ESTADO_COBRANZA, useHistorial, type Cliente } from '../lib/datos'
import { ClienteForm } from '../components/ClienteForm'

export default function Clientes() {
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const navegar = useNavigate()
  const { data = [], isLoading } = useQuery({
    queryKey: ['clientes'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clientes').select(COLUMNAS_CLIENTE).order('nombre')
      if (error) throw error
      return data as Cliente[]
    },
  })
  const t = normalizar(q.trim())
  const filas = data.filter((c) => !t || normalizar(`${c.nombre} ${c.ci} ${c.celular}`).includes(t))

  if (nuevo) {
    return (
      <div>
        <h1 className="titulo mb-4">Nuevo cliente</h1>
        <div className="tarjeta"><ClienteForm onGuardado={(c) => navegar(`/clientes/${c.id}`)} onCancelar={() => setNuevo(false)} /></div>
      </div>
    )
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h1 className="titulo">Clientes</h1>
        <button className="btn-principal" onClick={() => setNuevo(true)}>+ Nuevo cliente</button>
      </div>
      <input className="campo mt-4" placeholder="Buscar por nombre, CI o celular…" value={q} onChange={(e) => setQ(e.target.value)} />
      {isLoading && <p className="mt-4">Cargando…</p>}
      <ul className="mt-4 divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {filas.map((c) => (
          <li key={c.id}>
            <Link to={`/clientes/${c.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-crema">
              <div>
                <p className="font-extrabold text-verde">{c.nombre}</p>
                <p className="text-sm">CI {c.ci} · {c.celular}</p>
              </div>
              <div className="flex gap-1">
                {c.es_cliente_fijo && <span className="chip-al-dia">Fijo</span>}
                {c.bloqueado && <span className="chip-atrasado">Bloqueado</span>}
              </div>
            </Link>
          </li>
        ))}
        {!isLoading && filas.length === 0 && <li className="px-4 py-3">No hay clientes {t && 'con esa búsqueda'}.</li>}
      </ul>
    </div>
  )
}

export function ClienteDetalle() {
  const { id } = useParams()
  const clienteId = Number(id)
  const { perfil } = useAuth()
  const qc = useQueryClient()
  const [editando, setEditando] = useState(false)
  const verHistorial = perfil?.rol !== 'vendedor' // RN: el vendedor no ve el historial

  const { data: c } = useQuery({
    queryKey: ['cliente', clienteId],
    queryFn: async () => {
      const { data, error } = await supabase.from('clientes').select(COLUMNAS_CLIENTE).eq('id', clienteId).single()
      if (error) throw error
      return data as Cliente
    },
  })
  const { data: h } = useHistorial(verHistorial ? clienteId : undefined)
  const { data: creditos = [] } = useQuery({
    queryKey: ['creditos-cliente', clienteId],
    queryFn: async () => {
      const [cr, cart] = await Promise.all([
        supabase.from('creditos').select('id, numero_contrato, monto_total, estado, creado_en').eq('cliente_id', clienteId).order('creado_en', { ascending: false }),
        supabase.from('v_cartera').select('credito_id, saldo, estado_cobranza').eq('cliente_id', clienteId),
      ])
      if (cr.error) throw cr.error
      const m = new Map((cart.data ?? []).map((r) => [r.credito_id, r]))
      return (cr.data ?? []).map((r) => ({ ...r, cartera: m.get(r.id) }))
    },
  })

  if (!c) return <p>Cargando…</p>
  if (editando) {
    return (
      <div>
        <h1 className="titulo mb-4">Editar cliente</h1>
        <div className="tarjeta">
          <ClienteForm inicial={c} onCancelar={() => setEditando(false)}
            onGuardado={() => { setEditando(false); qc.invalidateQueries({ queryKey: ['cliente', clienteId] }); qc.invalidateQueries({ queryKey: ['clientes'] }) }} />
        </div>
      </div>
    )
  }

  const Dato = ({ t, v }: { t: string; v?: string | null }) => v ? <p><span className="font-bold text-verde">{t}:</span> {v}</p> : null

  return (
    <div>
      <Link to="/clientes" className="text-sm font-bold text-verde">← Clientes</Link>
      <div className="mt-2 flex items-start justify-between gap-3">
        <div>
          <h1 className="titulo">{c.nombre}</h1>
          <p>CI {c.ci} · {c.celular} {c.es_cliente_fijo && <span className="chip-al-dia ml-1">Cliente fijo</span>}</p>
        </div>
        <button className="btn-borde" onClick={() => setEditando(true)}>Editar</button>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="tarjeta space-y-1 text-sm">
          <Dato t="Dirección" v={c.direccion} />
          <Dato t="NIT" v={c.nit} /><Dato t="Razón social" v={c.razon_social} />
          <Dato t="Ocupación" v={c.ocupacion} /><Dato t="Empleador" v={c.empleador_nombre} />
          <Dato t="Familiar de referencia" v={`${c.referencia_nombre} · ${c.referencia_telefono}${c.referencia_parentesco ? ` (${c.referencia_parentesco})` : ''}`} />
          <Dato t="Notas" v={c.notas} />
        </div>
        {verHistorial && h && (
          <div className="tarjeta">
            <p className="mb-2 font-extrabold text-verde">Historial</p>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <p>Créditos: <b>{h.creditos_total}</b></p>
              <p>Activos: <b>{h.creditos_activos}</b></p>
              <p>Productos a crédito: <b>{h.productos_en_credito}</b></p>
              <p>Cuotas atrasadas: <b className={h.cuotas_atrasadas_hoy ? 'text-[#A3262A]' : ''}>{h.cuotas_atrasadas_hoy}</b></p>
              <p>Veces con más plazo: <b>{h.veces_con_mas_plazo}</b></p>
            </div>
          </div>
        )}
      </div>

      <h2 className="mt-6 mb-2 font-extrabold text-verde">Créditos</h2>
      <ul className="divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {creditos.map((cr) => {
          const est = cr.cartera ? ESTADO_COBRANZA[cr.cartera.estado_cobranza] : null
          return (
            <li key={cr.id}>
              <Link to={`/cobrar/${cr.id}`} className="flex items-center justify-between px-4 py-3 hover:bg-crema">
                <span><b>Contrato N° {cr.numero_contrato}</b> · {formatoFecha(cr.creado_en)} · {formatoBs(cr.monto_total)}</span>
                <span className="flex items-center gap-2">
                  {cr.cartera && <span className="text-sm">Saldo {formatoBs(cr.cartera.saldo)}</span>}
                  {est ? <span className={est.clase}>{est.texto}</span> : <span className="chip-al-dia capitalize">{cr.estado}</span>}
                </span>
              </Link>
            </li>
          )
        })}
        {creditos.length === 0 && <li className="px-4 py-3 text-sm">Sin créditos.</li>}
      </ul>
    </div>
  )
}
