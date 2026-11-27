import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoBs, formatoFecha, normalizar } from '../lib/format'
import {
  MEDIOS, MODALIDADES, hoyISO, mensajeError, primeraCuotaSugerida, useConfig, useHistorial, useProductosVenta,
  type Cliente, type MedioPago, type Modalidad, type ProductoVenta,
} from '../lib/datos'
import { BuscarCliente } from '../components/BuscarCliente'
import { GaranteCampo, type Garante } from '../components/GaranteCampo'

type Linea = { p: ProductoVenta; cantidad: number; rebaja: number; series: string[] }
type Resultado = { venta_id: number; numero: number; total: number; credito_id: number | null; numero_contrato: number | null; recibo_a_cuenta: number | null }

export default function Vender() {
  const { perfil } = useAuth()
  const qc = useQueryClient()
  const { data: cfg } = useConfig()
  const { data: productos = [] } = useProductosVenta()

  const [tipo, setTipo] = useState<'contado' | 'credito'>('contado')
  const [buscar, setBuscar] = useState('')
  const [lineas, setLineas] = useState<Linea[]>([])
  const [cliente, setCliente] = useState<Cliente | null>(null)
  const [medio, setMedio] = useState<MedioPago>('efectivo')
  const [factura, setFactura] = useState({ activa: false, numero: '', nit: '', razon: '' })
  const [entrega, setEntrega] = useState({ activa: false, direccion: '', referencia: '', fecha: hoyISO(), costo: '' })
  const [aCuenta, setACuenta] = useState('')
  const [modalidad, setModalidad] = useState<Modalidad>('mensual')
  const [cuotas, setCuotas] = useState(6)
  const [primera, setPrimera] = useState(primeraCuotaSugerida('mensual'))
  const [garante, setGarante] = useState<Garante | null>(null)
  const [documentos, setDocumentos] = useState(false)
  const [resultado, setResultado] = useState<Resultado | null>(null)

  const esCredito = tipo === 'credito'
  const rebajaFija = Number(cfg?.rebaja_fija_bs ?? 50)
  const rebajaMax = Number(cfg?.rebaja_maxima_bs ?? 100)
  const aCuentaMin = Number(cfg?.a_cuenta_minimo_bs ?? 500)
  const puedeAprobar = perfil?.rol === 'propietario' || perfil?.rol === 'encargado'

  const lista = (p: ProductoVenta) => (esCredito ? p.precio_credito : p.precio_contado)
  const total = lineas.reduce((s, l) => s + (lista(l.p) - l.rebaja) * l.cantidad, 0)
  const unidades = lineas.reduce((s, l) => s + l.cantidad, 0)
  const sugerida = lineas.reduce((s, l) => s + (l.p.a_cuenta_sugerida ?? aCuentaMin) * l.cantidad, 0)
  const aCuentaNum = aCuenta === '' ? sugerida : Number(aCuenta)
  const financiado = Math.max(total - aCuentaNum, 0)

  const resultados = useMemo(() => {
    const q = normalizar(buscar.trim())
    if (q.length < 2) return []
    return productos.filter((p) => normalizar(`${p.producto} ${p.detalle}`).includes(q)).slice(0, 8)
  }, [buscar, productos])

  // Números de serie disponibles de los productos que los llevan (N6)
  const idsSerie = lineas.filter((l) => l.p.lleva_serie).map((l) => l.p.id)
  const { data: series = [] } = useQuery({
    queryKey: ['series', idsSerie.join(',')],
    enabled: idsSerie.length > 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('unidades_serie').select('variante_id, numero_serie')
        .in('variante_id', idsSerie).eq('estado', 'en_stock').order('numero_serie')
      if (error) throw error
      return data as { variante_id: number; numero_serie: string }[]
    },
  })

  const { data: historial } = useHistorial(esCredito && puedeAprobar ? cliente?.id : undefined)
  const limite = historial ? (historial.es_cliente_fijo ? Number(cfg?.max_productos_credito_fijo ?? 6) : Number(cfg?.max_productos_credito_normal ?? 1)) : null

  const { data: plan = [] } = useQuery({
    queryKey: ['simular', financiado, modalidad, cuotas, primera],
    enabled: esCredito && financiado > 0 && cuotas > 0 && !!primera,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('simular_plan', { p_monto: financiado, p_modalidad: modalidad, p_numero_cuotas: cuotas, p_fecha_primera: primera })
      if (error) throw error
      return data as { numero: number; fecha_vencimiento: string; monto: number }[]
    },
  })

  const confirmar = useMutation({
    mutationFn: async () => {
      const p: Record<string, unknown> = {
        tipo, medio_pago: medio, cliente_id: cliente?.id ?? null,
        items: lineas.map((l) => ({ variante_id: l.p.id, cantidad: l.cantidad, precio_unitario: lista(l.p) - l.rebaja, series: l.p.lleva_serie ? l.series : undefined })),
      }
      if (factura.activa) p.factura = { numero: factura.numero, nit: factura.nit, razon: factura.razon }
      if (entrega.activa) p.entrega = { direccion: entrega.direccion, referencia: entrega.referencia, fecha_programada: entrega.fecha, costo_envio: Number(entrega.costo || 0) }
      if (esCredito) p.credito = { a_cuenta: aCuentaNum, modalidad, numero_cuotas: cuotas, fecha_primera_cuota: primera, garante_id: garante?.id ?? null, documentos_archivados: documentos }
      const { data, error } = await supabase.rpc('registrar_venta', { p })
      if (error) throw error
      return data as Resultado
    },
    onSuccess: (r) => {
      setResultado(r)
      qc.invalidateQueries()
    },
  })

  function agregar(p: ProductoVenta) {
    setBuscar('')
    if (lineas.some((l) => l.p.id === p.id)) return
    setLineas([...lineas, { p, cantidad: 1, rebaja: 0, series: [] }])
  }
  const cambiar = (i: number, c: Partial<Linea>) => setLineas(lineas.map((l, j) => (j === i ? { ...l, ...c } : l)))
  function nuevaVenta() {
    setResultado(null); setLineas([]); setCliente(null); setFactura({ activa: false, numero: '', nit: '', razon: '' })
    setEntrega({ activa: false, direccion: '', referencia: '', fecha: hoyISO(), costo: '' }); setACuenta(''); setGarante(null); setDocumentos(false)
    confirmar.reset()
  }

  if (resultado) {
    return (
      <div className="mx-auto max-w-md text-center">
        <div className="tarjeta">
          <p className="text-sm font-bold uppercase tracking-widest text-cafe/70">Venta registrada</p>
          <p className="mt-1 text-4xl font-black text-verde">N° {resultado.numero}</p>
          <p className="mt-2 text-xl font-bold">{formatoBs(resultado.total)}</p>
          {resultado.numero_contrato && <p className="mt-2">Contrato de crédito <b>N° {resultado.numero_contrato}</b></p>}
          {resultado.recibo_a_cuenta && <p>Recibo del a cuenta <b>N° {resultado.recibo_a_cuenta}</b></p>}
        </div>
        <div className="mt-4 flex justify-center gap-3">
          <button className="btn-principal" onClick={nuevaVenta}>Nueva venta</button>
          {resultado.credito_id && <Link className="btn-borde" to={`/imprimir/contrato/${resultado.credito_id}`}>Contrato (PDF)</Link>}
          {resultado.credito_id && <Link className="btn-borde" to={`/cobrar/${resultado.credito_id}`}>Ver crédito</Link>}
          <Link className="btn-borde" to={`/imprimir/venta/${resultado.venta_id}`}>Nota de venta</Link>
        </div>
      </div>
    )
  }

  const faltanSeries = lineas.some((l) => l.p.lleva_serie && l.series.filter(Boolean).length !== l.cantidad)
  const rebajaSinPermiso = perfil?.rol !== 'propietario' && lineas.some((l) => l.rebaja > rebajaFija)
  const problemas: string[] = []
  if (!lineas.length) problemas.push('Agrega al menos un producto.')
  if (faltanSeries) problemas.push('Elige el número de serie de cada unidad.')
  if (rebajaSinPermiso) problemas.push(`Una rebaja mayor a Bs ${rebajaFija} la registra la dueña.`)
  if (esCredito) {
    if (!puedeAprobar) problemas.push('Solo la dueña o el encargado aprueban créditos. Pídeles que confirmen esta venta.')
    if (!cliente) problemas.push('Elige el cliente.')
    if (historial?.cuotas_atrasadas_hoy) problemas.push(`El cliente tiene ${historial.cuotas_atrasadas_hoy} cuota(s) atrasada(s).`)
    if (historial && limite !== null && historial.productos_en_credito + unidades > limite) problemas.push(`Límite: ${limite} producto(s) a crédito; ya tiene ${historial.productos_en_credito}.`)
    if (aCuentaNum < aCuentaMin && perfil?.rol !== 'propietario') problemas.push(`El a cuenta mínimo es ${formatoBs(aCuentaMin)}.`)
    if (lineas.length && aCuentaNum >= total) problemas.push('El a cuenta debe ser menor al total.')
    if (!documentos) problemas.push('Marca que los documentos del cliente están archivados.')
  }
  if (entrega.activa && !entrega.direccion.trim()) problemas.push('Escribe la dirección de entrega.')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="titulo">Nueva venta</h1>
          <p className="text-sm"><Link to="/ventas" className="font-bold text-verde hover:underline">Historial de ventas</Link> · <Link to="/apartados" className="font-bold text-verde hover:underline">¿Solo quiere apartar?</Link></p>
        </div>
        <div className="grid grid-cols-2 rounded-xl bg-white p-1 ring-1 ring-arena">
          {(['contado', 'credito'] as const).map((t) => (
            <button key={t} type="button" onClick={() => setTipo(t)}
              className={`rounded-lg px-5 py-2 font-extrabold ${tipo === t ? 'bg-verde text-white' : 'text-verde'}`}>
              {t === 'contado' ? 'Al contado' : 'A crédito'}
            </button>
          ))}
        </div>
      </div>

      {/* Paso 1: productos */}
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">1 · Productos</h2>
        <input className="campo" placeholder="Buscar producto, color o medida…" value={buscar} onChange={(e) => setBuscar(e.target.value)} />
        {resultados.length > 0 && (
          <ul className="mt-2 divide-y divide-arena rounded-xl ring-1 ring-arena">
            {resultados.map((p) => (
              <li key={p.id}>
                <button type="button" disabled={p.disponible <= 0} onClick={() => agregar(p)}
                  className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-crema disabled:opacity-50">
                  <span><b className="text-verde">{p.producto}</b><span className="block text-sm">{p.detalle}</span></span>
                  <span className="text-right text-sm"><b>{formatoBs(lista(p))}</b><span className="block">{p.disponible} disp.</span></span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <ul className="mt-4 flex flex-col gap-3">
          {lineas.map((l, i) => (
            <li key={l.p.id} className="rounded-xl bg-crema p-3">
              <div className="flex items-start justify-between gap-2">
                <div><p className="font-extrabold text-verde">{l.p.producto}</p><p className="text-sm">{l.p.detalle}</p></div>
                <button type="button" className="text-sm font-bold text-terracota" onClick={() => setLineas(lineas.filter((_, j) => j !== i))}>Quitar</button>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 text-sm">
                <label>Cantidad
                  <input type="number" min={1} max={l.p.disponible} className="campo mt-1" value={l.cantidad}
                    onChange={(e) => cambiar(i, { cantidad: Math.max(1, Math.min(l.p.disponible, Number(e.target.value) || 1)) })} />
                </label>
                <label>Rebaja (Bs)
                  <input type="number" min={0} max={rebajaMax} step="1" className="campo mt-1" value={l.rebaja}
                    onChange={(e) => cambiar(i, { rebaja: Math.max(0, Math.min(rebajaMax, Number(e.target.value) || 0)) })} />
                </label>
                <div><span>Precio</span>
                  <p className="mt-2 font-bold">{formatoBs(lista(l.p) - l.rebaja)}</p>
                  {l.rebaja > 0 && <p className="text-xs line-through">{formatoBs(lista(l.p))}</p>}
                </div>
              </div>
              {l.rebaja > rebajaFija && <p className="mt-1 text-xs font-bold text-dorado-oscuro">Rebaja mayor a Bs {rebajaFija}: necesita autorización de la dueña.</p>}
              {l.p.lleva_serie && (
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {Array.from({ length: l.cantidad }, (_, k) => (
                    <select key={k} className="campo" value={l.series[k] ?? ''}
                      onChange={(e) => { const s = [...l.series]; s[k] = e.target.value; cambiar(i, { series: s }) }}>
                      <option value="">N° de serie unidad {k + 1}…</option>
                      {series.filter((s) => s.variante_id === l.p.id && (s.numero_serie === l.series[k] || !l.series.includes(s.numero_serie)))
                        .map((s) => <option key={s.numero_serie} value={s.numero_serie}>{s.numero_serie}</option>)}
                    </select>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
        {lineas.length > 0 && <p className="mt-3 text-right text-2xl font-black text-verde">Total {formatoBs(total)}</p>}
      </section>

      {/* Paso 2: cliente */}
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">2 · Cliente {esCredito ? '' : '(opcional)'}</h2>
        {cliente ? (
          <div className="flex items-center justify-between rounded-xl bg-neblina px-3 py-2">
            <span><b>{cliente.nombre}</b> · CI {cliente.ci} · {cliente.celular} {cliente.es_cliente_fijo && <span className="chip-al-dia ml-1">Fijo</span>}</span>
            <button type="button" className="text-sm font-bold text-terracota" onClick={() => setCliente(null)}>Cambiar</button>
          </div>
        ) : (
          <BuscarCliente onElegir={(c) => { setCliente(c); setFactura((f) => ({ ...f, nit: c.nit ?? '', razon: c.razon_social ?? '' })) }} />
        )}
        {esCredito && historial && (
          <p className="mt-2 text-sm">
            Productos a crédito: <b>{historial.productos_en_credito}</b> de {limite} · Cuotas atrasadas:{' '}
            <b className={historial.cuotas_atrasadas_hoy ? 'text-[#A3262A]' : ''}>{historial.cuotas_atrasadas_hoy}</b> · Veces con más plazo: <b>{historial.veces_con_mas_plazo}</b>
          </p>
        )}
      </section>

      {/* Pasos 3 y 4: crédito */}
      {esCredito && (
        <section className="tarjeta">
          <h2 className="mb-3 font-extrabold text-verde">3 · Garante y documentos</h2>
          <p className="mb-2 text-sm">Garante (si no tiene, queda el familiar de referencia del cliente).</p>
          <GaranteCampo valor={garante} onCambio={setGarante} />
          <label className="mt-4 flex items-center gap-2 font-bold text-verde">
            <input type="checkbox" className="h-5 w-5 accent-terracota" checked={documentos} onChange={(e) => setDocumentos(e.target.checked)} />
            Documentos archivados (boleta de pago, NIT o datos del empleador)
          </label>

          <h2 className="mt-6 mb-3 font-extrabold text-verde">4 · A cuenta y cuotas</h2>
          <div className="grid gap-3 sm:grid-cols-4">
            <label className="etiqueta">A cuenta (mín. {formatoBs(aCuentaMin)})
              <input type="number" min={0} className="campo mt-1 font-normal" value={aCuenta === '' ? sugerida : aCuenta} onChange={(e) => setACuenta(e.target.value)} />
            </label>
            <label className="etiqueta">Modalidad
              <select className="campo mt-1 font-normal" value={modalidad} onChange={(e) => { const m = e.target.value as Modalidad; setModalidad(m); setPrimera(primeraCuotaSugerida(m)) }}>
                {Object.entries(MODALIDADES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </label>
            <label className="etiqueta">N° de cuotas
              <input type="number" min={1} max={120} className="campo mt-1 font-normal" value={cuotas} onChange={(e) => setCuotas(Math.max(1, Number(e.target.value) || 1))} />
            </label>
            <label className="etiqueta">Primera cuota
              <input type="date" className="campo mt-1 font-normal" value={primera} onChange={(e) => setPrimera(e.target.value)} />
            </label>
          </div>
          <p className="mt-3">Saldo a pagar en cuotas: <b>{formatoBs(financiado)}</b> · sin intereses</p>
          {plan.length > 0 && (
            <div className="mt-2 max-h-56 overflow-y-auto rounded-xl ring-1 ring-arena">
              <table className="w-full text-sm">
                <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">Cuota</th><th className="p-2 text-left">Vence</th><th className="p-2 text-right">Monto</th></tr></thead>
                <tbody className="divide-y divide-arena">
                  {plan.map((q) => <tr key={q.numero}><td className="p-2">{q.numero}</td><td className="p-2">{formatoFecha(q.fecha_vencimiento + 'T12:00:00')}</td><td className="p-2 text-right">{formatoBs(q.monto)}</td></tr>)}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Paso final: pago, factura y entrega */}
      <section className="tarjeta">
        <h2 className="mb-3 font-extrabold text-verde">{esCredito ? '5 · Confirmar' : '3 · Pago'}</h2>
        <p className="etiqueta">{esCredito ? 'Medio de pago del a cuenta' : 'Medio de pago'}</p>
        <div className="flex flex-wrap gap-2">
          {(Object.keys(MEDIOS) as MedioPago[]).map((m) => (
            <button key={m} type="button" onClick={() => setMedio(m)}
              className={`rounded-xl px-4 py-2 font-bold ring-1 ${medio === m ? 'bg-verde text-white ring-verde' : 'ring-arena'}`}>{MEDIOS[m]}</button>
          ))}
        </div>

        <label className="mt-4 flex items-center gap-2 font-bold text-verde">
          <input type="checkbox" className="h-5 w-5 accent-terracota" checked={factura.activa} onChange={(e) => setFactura({ ...factura, activa: e.target.checked })} />
          Lleva factura (talonario)
        </label>
        {factura.activa && (
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <input className="campo" placeholder="N° de factura del talonario" value={factura.numero} onChange={(e) => setFactura({ ...factura, numero: e.target.value })} />
            <input className="campo" placeholder="NIT" value={factura.nit} onChange={(e) => setFactura({ ...factura, nit: e.target.value })} />
            <input className="campo" placeholder="Razón social" value={factura.razon} onChange={(e) => setFactura({ ...factura, razon: e.target.value })} />
          </div>
        )}

        <label className="mt-4 flex items-center gap-2 font-bold text-verde">
          <input type="checkbox" className="h-5 w-5 accent-terracota" checked={entrega.activa}
            onChange={(e) => setEntrega({ ...entrega, activa: e.target.checked, direccion: entrega.direccion || cliente?.direccion || '' })} />
          Entrega a domicilio
        </label>
        {entrega.activa && (
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            <input className="campo" placeholder="Dirección *" value={entrega.direccion} onChange={(e) => setEntrega({ ...entrega, direccion: e.target.value })} />
            <input className="campo" placeholder="Referencia" value={entrega.referencia} onChange={(e) => setEntrega({ ...entrega, referencia: e.target.value })} />
            <label className="text-sm">Fecha<input type="date" className="campo mt-1" value={entrega.fecha} onChange={(e) => setEntrega({ ...entrega, fecha: e.target.value })} /></label>
            <label className="text-sm">Costo de envío (Bs)<input type="number" min={0} className="campo mt-1" value={entrega.costo} onChange={(e) => setEntrega({ ...entrega, costo: e.target.value })} /></label>
          </div>
        )}

        {problemas.length > 0 && (
          <ul className="mt-4 list-inside list-disc rounded-xl bg-[#FBEBC8] px-4 py-2 text-sm font-bold text-dorado-oscuro">
            {problemas.map((p) => <li key={p}>{p}</li>)}
          </ul>
        )}
        {confirmar.error && <p className="mt-4 rounded-xl bg-[#F8DADA] px-3 py-2 text-sm font-bold text-[#A3262A]">{mensajeError(confirmar.error)}</p>}

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-xl font-black text-verde">{esCredito ? `A cuenta hoy: ${formatoBs(aCuentaNum)}` : `Cobrar: ${formatoBs(total)}`}</p>
          <button className="btn-principal" disabled={problemas.length > 0 || confirmar.isPending} onClick={() => confirmar.mutate()}>
            {confirmar.isPending ? 'Guardando…' : esCredito ? 'Aprobar crédito y vender' : 'Confirmar venta'}
          </button>
        </div>
      </section>
    </div>
  )
}
