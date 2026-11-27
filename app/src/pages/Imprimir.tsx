import { useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs, formatoFecha } from '../lib/format'
import { fechaLarga, montoEnLetras } from '../lib/letras'
import { MEDIOS, type MedioPago } from '../lib/datos'
import { Firmas, Hoja, useTienda } from '../components/Hoja'

const MOD_PLURAL: Record<string, string> = { diaria: 'diarias', semanal: 'semanales', quincenal: 'quincenales', mensual: 'mensuales' }
const nombreItem = (i: any) => [i.variantes?.productos?.nombre, i.variantes?.color, i.variantes?.medida].filter(Boolean).join(' ')
const rellenar = (plantilla: string, datos: Record<string, string>) =>
  plantilla.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, k: string) => datos[k] ?? `{{${k}}}`)
const Cargando = () => <p className="p-6">Cargando…</p>

/** Contrato de crédito con el formato actual de la tienda (N8: plantilla configurable). */
export function Contrato() {
  const { id } = useParams()
  const creditoId = Number(id)
  const { data: conf } = useTienda()
  const { data } = useQuery({
    queryKey: ['contrato', creditoId],
    queryFn: async () => {
      const { data: c, error } = await supabase.from('creditos')
        .select('id, numero_contrato, monto_total, a_cuenta, creado_en, venta_id, clientes(nombre, ci, celular, direccion), garantes(nombre, ci, celular, direccion), ventas(venta_items(id, cantidad, precio_unitario, subtotal, variantes(color, medida, productos(nombre))))')
        .eq('id', creditoId).single()
      if (error) throw error
      const [pl, se] = await Promise.all([
        supabase.from('planes_pago').select('id, modalidad, numero_cuotas, fecha_primera_cuota, monto_plan, cuotas_credito(numero, fecha_vencimiento, monto)').eq('credito_id', creditoId).eq('vigente', true).single(),
        supabase.from('unidades_serie').select('numero_serie, venta_item_id, venta_items!inner(venta_id)').eq('venta_items.venta_id', (c as any).venta_id),
      ])
      return { c: c as any, plan: pl.data as any, series: (se.data ?? []) as any[] }
    },
  })
  if (!data || !conf) return <Cargando />
  const { c, plan, series } = data
  const items: any[] = c.ventas?.venta_items ?? []
  const cuotas: any[] = [...(plan?.cuotas_credito ?? [])].sort((a, b) => a.numero - b.numero)
  const primera = cuotas[0], ultima = cuotas[cuotas.length - 1]
  const saldo = Number(c.monto_total) - Number(c.a_cuenta)
  const cuotaTexto = primera ? formatoBs(primera.monto) + (ultima && Number(ultima.monto) !== Number(primera.monto) ? ` (la última de ${formatoBs(ultima.monto)})` : '') : ''
  const texto = rellenar(conf.plantilla, {
    productos: items.map((i) => `${i.cantidad} ${nombreItem(i)}`).join(', '),
    fecha: fechaLarga(c.creado_en), cliente: c.clientes.nombre, ci: c.clientes.ci, celular: c.clientes.celular,
    saldo: `${formatoBs(saldo)} (${montoEnLetras(saldo)})`, numero_cuotas: String(plan?.numero_cuotas ?? ''),
    modalidad: MOD_PLURAL[plan?.modalidad] ?? '', cuota: cuotaTexto, primera_cuota: primera ? fechaLarga(primera.fecha_vencimiento) : '',
    total: formatoBs(c.monto_total), a_cuenta: formatoBs(c.a_cuenta), contrato: String(c.numero_contrato),
  })

  return (
    <Hoja titulo={`Contrato ${c.numero_contrato} - ${c.clientes.nombre}`}>
      <h1 className="mt-4 text-center text-lg font-black uppercase">Cuenta de {c.clientes.nombre}</h1>
      <p className="text-center text-xs">Contrato N° {c.numero_contrato} · {formatoFecha(c.creado_en)}</p>
      <table className="mt-4 w-full border-collapse border border-black text-xs">
        <thead><tr className="bg-[#eee]">{['N°', 'DETALLE', 'UNIDAD', 'PRECIO UNI', 'TOTAL'].map((h) => <th key={h} className="border border-black p-1.5">{h}</th>)}</tr></thead>
        <tbody>
          {items.map((i, k) => {
            const s = series.filter((x) => x.venta_item_id === i.id).map((x) => x.numero_serie)
            return (
              <tr key={i.id}>
                <td className="border border-black p-1.5 text-center">{k + 1}</td>
                <td className="border border-black p-1.5 uppercase">{nombreItem(i)}{s.length > 0 && <span className="block text-[10px] normal-case">Serie: {s.join(', ')}</span>}</td>
                <td className="border border-black p-1.5 text-center">{i.cantidad}</td>
                <td className="border border-black p-1.5 text-right">{formatoBs(i.precio_unitario)}</td>
                <td className="border border-black p-1.5 text-right">{formatoBs(i.subtotal)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <table className="mt-2 w-full border-collapse border border-black text-xs">
        <thead><tr className="bg-[#eee]">{['TOTAL', 'A CUENTA', 'SALDO', `PAGO (${plan?.numero_cuotas ?? ''} cuotas ${MOD_PLURAL[plan?.modalidad] ?? ''})`].map((h) => <th key={h} className="border border-black p-1.5">{h}</th>)}</tr></thead>
        <tbody><tr className="text-center font-bold">
          <td className="border border-black p-1.5">{formatoBs(c.monto_total)}</td><td className="border border-black p-1.5">{formatoBs(c.a_cuenta)}</td>
          <td className="border border-black p-1.5">{formatoBs(saldo)}</td><td className="border border-black p-1.5">{cuotaTexto}</td>
        </tr></tbody>
      </table>

      <p className="mt-4 text-justify">{texto}</p>
      {c.garantes && <p className="mt-2">Garante: <b>{c.garantes.nombre}</b> CI. {c.garantes.ci} CEL: {c.garantes.celular}, con domicilio en {c.garantes.direccion}.</p>}
      <p className="mt-2 font-bold">{conf.clausula}</p>

      <h2 className="mt-5 text-sm font-black">PLAN DE PAGOS</h2>
      <table className="mt-1 w-full border-collapse border border-black text-xs">
        <thead><tr className="bg-[#eee]">{['CUOTA', 'VENCE', 'MONTO', 'FECHA DE PAGO', 'PAGADO', 'FIRMA'].map((h) => <th key={h} className="border border-black p-1">{h}</th>)}</tr></thead>
        <tbody>
          {cuotas.map((q) => (
            <tr key={q.numero}>
              <td className="border border-black p-1 text-center">{q.numero}</td><td className="border border-black p-1 text-center">{formatoFecha(q.fecha_vencimiento + 'T12:00:00')}</td>
              <td className="border border-black p-1 text-right">{formatoBs(q.monto)}</td><td className="border border-black p-1" /><td className="border border-black p-1" /><td className="w-28 border border-black p-1" />
            </tr>
          ))}
        </tbody>
      </table>

      <Firmas izquierda={['ENTREGUÉ CONFORME', conf.tienda?.propietario ? `Sr. ${conf.tienda.propietario}` : 'Lindo Hogar']} derecha={['RECIBÍ CONFORME', c.clientes.nombre]}
        extra={c.garantes ? ['GARANTE', c.garantes.nombre] : undefined} />
    </Hoja>
  )
}

function Recibo({ numero, fecha, de, monto, concepto, medio, saldo, titulo }: { numero: number; fecha: string; de: string; monto: number; concepto: string; medio: string; saldo?: number; titulo: string }) {
  const { data: conf } = useTienda()
  return (
    <Hoja titulo={titulo} media>
      <div className="mt-4 flex items-center justify-between">
        <h1 className="text-xl font-black">RECIBO</h1>
        <p className="rounded border-2 border-terracota px-3 py-1 text-lg font-black text-terracota">N° {String(numero).padStart(6, '0')}</p>
      </div>
      <p className="text-right text-sm">{fechaLarga(fecha)}</p>
      <div className="mt-3 rounded border border-black p-2 text-right text-xl font-black">{formatoBs(monto)}</div>
      <dl className="mt-4 grid grid-cols-[9rem_1fr] gap-y-2">
        <dt className="font-bold">Recibí de:</dt><dd className="border-b border-dotted border-black uppercase">{de}</dd>
        <dt className="font-bold">La suma de:</dt><dd className="border-b border-dotted border-black">{montoEnLetras(monto)}</dd>
        <dt className="font-bold">Por concepto de:</dt><dd className="border-b border-dotted border-black">{concepto}</dd>
        <dt className="font-bold">Medio de pago:</dt><dd className="border-b border-dotted border-black">{medio}</dd>
        {saldo !== undefined && <><dt className="font-bold">Saldo pendiente:</dt><dd className="border-b border-dotted border-black font-bold">{formatoBs(saldo)}</dd></>}
      </dl>
      <Firmas izquierda={['RECIBÍ CONFORME', conf?.tienda?.nombre ?? 'Lindo Hogar']} derecha={['ENTREGUÉ CONFORME', de]} />
    </Hoja>
  )
}

/** Recibo de abono o a cuenta de un crédito (RN-25). */
export function ReciboCredito() {
  const { id } = useParams()
  const { data } = useQuery({
    queryKey: ['recibo-credito', id],
    queryFn: async () => {
      const { data: p, error } = await supabase.from('pagos_credito')
        .select('id, numero_recibo, monto, medio_pago, es_a_cuenta, fecha_pago, anulado, credito_id, creditos(numero_contrato, monto_total, clientes(nombre))').eq('id', Number(id)).single()
      if (error) throw error
      const { data: prev } = await supabase.from('pagos_credito').select('monto').eq('credito_id', (p as any).credito_id).eq('anulado', false).lte('fecha_pago', (p as any).fecha_pago)
      const pagado = (prev ?? []).reduce((s, r) => s + Number(r.monto), 0)
      return { p: p as any, saldo: Number((p as any).creditos.monto_total) - pagado }
    },
  })
  if (!data) return <Cargando />
  const { p, saldo } = data
  return <Recibo titulo={`Recibo ${p.numero_recibo}`} numero={p.numero_recibo} fecha={p.fecha_pago} de={p.creditos.clientes.nombre} monto={Number(p.monto)}
    concepto={`${p.es_a_cuenta ? 'A cuenta' : 'Abono'} del crédito, contrato N° ${p.creditos.numero_contrato}${p.anulado ? ' (ANULADO)' : ''}`}
    medio={MEDIOS[p.medio_pago as MedioPago]} saldo={saldo} />
}

/** Recibo de un pago de apartado. */
export function ReciboApartado() {
  const { id } = useParams()
  const { data } = useQuery({
    queryKey: ['recibo-apartado', id],
    queryFn: async () => {
      const { data: p, error } = await supabase.from('apartado_pagos')
        .select('id, numero_recibo, monto, medio_pago, creado_en, apartado_id, apartados(numero, total, clientes(nombre))').eq('id', Number(id)).single()
      if (error) throw error
      const { data: prev } = await supabase.from('apartado_pagos').select('monto').eq('apartado_id', (p as any).apartado_id).eq('anulado', false).lte('creado_en', (p as any).creado_en)
      return { p: p as any, saldo: Number((p as any).apartados.total) - (prev ?? []).reduce((s, r) => s + Number(r.monto), 0) }
    },
  })
  if (!data) return <Cargando />
  const { p, saldo } = data
  return <Recibo titulo={`Recibo ${p.numero_recibo}`} numero={p.numero_recibo} fecha={p.creado_en} de={p.apartados.clientes.nombre} monto={Number(p.monto)}
    concepto={`Pago del apartado N° ${p.apartados.numero}`} medio={MEDIOS[p.medio_pago as MedioPago]} saldo={saldo} />
}

/** Nota de venta (la factura se hace en el talonario físico). */
export function NotaVenta() {
  const { id } = useParams()
  const { data } = useQuery({
    queryKey: ['nota-venta', id],
    queryFn: async () => {
      const { data: v, error } = await supabase.from('ventas')
        .select('id, numero, tipo, total, total_lista, estado, medio_pago, creado_en, factura_numero, clientes(nombre, ci), venta_items(id, cantidad, precio_lista, precio_unitario, subtotal, variantes(color, medida, productos(nombre)))').eq('id', Number(id)).single()
      if (error) throw error
      const { data: se } = await supabase.from('unidades_serie').select('numero_serie, venta_item_id, venta_items!inner(venta_id)').eq('venta_items.venta_id', Number(id))
      return { v: v as any, series: (se ?? []) as any[] }
    },
  })
  if (!data) return <Cargando />
  const { v, series } = data
  const rebaja = Number(v.total_lista) - Number(v.total)
  return (
    <Hoja titulo={`Nota de venta ${v.numero}`} media>
      <div className="mt-4 flex items-center justify-between">
        <h1 className="text-xl font-black">NOTA DE VENTA {v.estado === 'anulada' && <span className="text-[#A3262A]">(ANULADA)</span>}</h1>
        <p className="rounded border-2 border-terracota px-3 py-1 text-lg font-black text-terracota">N° {String(v.numero).padStart(6, '0')}</p>
      </div>
      <p className="mt-1">{fechaLarga(v.creado_en)} · {v.tipo === 'credito' ? 'A crédito' : 'Al contado'}{v.medio_pago && ` · ${MEDIOS[v.medio_pago as MedioPago]}`}</p>
      {v.clientes && <p>Cliente: <b className="uppercase">{v.clientes.nombre}</b> · CI {v.clientes.ci}</p>}
      <table className="mt-3 w-full border-collapse border border-black text-xs">
        <thead><tr className="bg-[#eee]">{['CANT.', 'DETALLE', 'P. UNIT.', 'SUBTOTAL'].map((h) => <th key={h} className="border border-black p-1.5">{h}</th>)}</tr></thead>
        <tbody>
          {v.venta_items.map((i: any) => {
            const s = series.filter((x) => x.venta_item_id === i.id).map((x) => x.numero_serie)
            return (
              <tr key={i.id}>
                <td className="border border-black p-1.5 text-center">{i.cantidad}</td>
                <td className="border border-black p-1.5 uppercase">{nombreItem(i)}{s.length > 0 && <span className="block text-[10px] normal-case">Serie: {s.join(', ')}</span>}</td>
                <td className="border border-black p-1.5 text-right">{formatoBs(i.precio_unitario)}</td>
                <td className="border border-black p-1.5 text-right">{formatoBs(i.subtotal)}</td>
              </tr>
            )
          })}
        </tbody>
        <tfoot>
          {rebaja > 0 && <tr><td colSpan={3} className="border border-black p-1.5 text-right">Rebaja aplicada</td><td className="border border-black p-1.5 text-right">{formatoBs(rebaja)}</td></tr>}
          <tr className="font-black"><td colSpan={3} className="border border-black p-1.5 text-right">TOTAL</td><td className="border border-black p-1.5 text-right">{formatoBs(v.total)}</td></tr>
        </tfoot>
      </table>
      <p className="mt-2">Son: {montoEnLetras(v.total)}</p>
      {v.factura_numero && <p className="text-xs">Factura N° {v.factura_numero} (talonario)</p>}
      <p className="mt-2 text-xs">Cambios solo dentro de las 24 horas, por un producto del mismo valor. No se devuelve dinero.</p>
      <Firmas izquierda={['ENTREGUÉ CONFORME', 'Lindo Hogar']} derecha={['RECIBÍ CONFORME', v.clientes?.nombre ?? 'Cliente']} />
    </Hoja>
  )
}
