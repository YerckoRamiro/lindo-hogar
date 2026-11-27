import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs, formatoFecha } from '../lib/format'
import { enlaceWhatsApp, hoyISO, mensajeError } from '../lib/datos'

const ESTADO: Record<string, { t: string; c: string }> = {
  pendiente: { t: 'Pendiente', c: 'chip-por-vencer' }, en_camino: { t: 'En camino', c: 'chip-por-vencer' },
  entregado: { t: 'Entregado', c: 'chip-al-dia' }, cancelada: { t: 'Cancelada', c: 'chip-atrasado' },
}

/** Entregas a domicilio: las de hoy, las atrasadas y las próximas (RN-61). */
export default function Entregas() {
  const qc = useQueryClient()
  const [todas, setTodas] = useState(false)
  const { data = [], isLoading } = useQuery({
    queryKey: ['entregas', todas],
    queryFn: async () => {
      let q = supabase.from('entregas').select('id, direccion, referencia, fecha_programada, estado, costo_envio, recibido_por, entregado_en, notas, ventas(id, numero, clientes(nombre, celular), venta_items(cantidad, variantes(color, productos(nombre))))').order('fecha_programada')
      q = todas ? q.limit(200) : q.in('estado', ['pendiente', 'en_camino'])
      const { data, error } = await q
      if (error) throw error
      return data as any[]
    },
  })
  const cambiar = useMutation({
    mutationFn: async ({ id, cambios }: { id: number; cambios: Record<string, unknown> }) => { const { error } = await supabase.from('entregas').update(cambios).eq('id', id); if (error) throw error },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['entregas'] }); qc.invalidateQueries({ queryKey: ['resumen-inicio'] }) },
  })
  const hoy = hoyISO()

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Entregas</h1>
        <label className="flex items-center gap-2 font-bold text-verde"><input type="checkbox" className="h-5 w-5 accent-terracota" checked={todas} onChange={(e) => setTodas(e.target.checked)} />Ver también entregadas</label>
      </div>
      <p className="text-cafe/70">Para programar una entrega, abre la venta en Ventas.</p>
      {isLoading && <p className="mt-4">Cargando…</p>}
      {cambiar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(cambiar.error)}</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {data.map((e) => {
          const atrasada = ['pendiente', 'en_camino'].includes(e.estado) && e.fecha_programada < hoy
          const c = e.ventas?.clientes
          return (
            <li key={e.id} className={`tarjeta ${e.fecha_programada === hoy && e.estado !== 'entregado' ? 'ring-2 ring-dorado' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-extrabold text-verde">{formatoFecha(e.fecha_programada + 'T12:00:00')}{e.fecha_programada === hoy && ' · HOY'}{atrasada && <span className="chip-atrasado ml-2">Atrasada</span>}</p>
                  <p>{e.direccion}{e.referencia && ` (${e.referencia})`}</p>
                  <p className="text-sm">{c?.nombre} · {c?.celular} · <Link className="underline" to={`/ventas/${e.ventas?.id}`}>Venta N° {e.ventas?.numero}</Link> · envío {formatoBs(e.costo_envio)}</p>
                  <p className="text-sm">{(e.ventas?.venta_items ?? []).map((i: any) => `${i.cantidad} × ${i.variantes?.productos?.nombre}${i.variantes?.color ? ` ${i.variantes.color}` : ''}`).join(', ')}</p>
                  {e.recibido_por && <p className="text-sm">Recibió: {e.recibido_por}</p>}
                </div>
                <span className={ESTADO[e.estado].c}>{ESTADO[e.estado].t}</span>
              </div>
              {['pendiente', 'en_camino'].includes(e.estado) && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {e.estado === 'pendiente' && <button className="btn-secundario" onClick={() => cambiar.mutate({ id: e.id, cambios: { estado: 'en_camino' } })}>Salió a entregar</button>}
                  <button className="btn-principal" onClick={() => { const r = window.prompt('¿Quién recibió?', c?.nombre ?? ''); if (r !== null) cambiar.mutate({ id: e.id, cambios: { estado: 'entregado', entregado_en: new Date().toISOString(), recibido_por: r || null } }) }}>Entregado</button>
                  {c?.celular && <a className="btn-borde" target="_blank" rel="noreferrer" href={enlaceWhatsApp(c.celular, `Hola ${c.nombre}, le saludamos de Lindo Hogar. Estamos en camino con su pedido a ${e.direccion}.`)}>Avisar por WhatsApp</a>}
                  {/* Calendario en vez de escribir la fecha a mano (revisión 27/11/2026) */}
                  <label className="flex items-center gap-2 text-sm font-bold text-terracota">Cambiar fecha
                    <input type="date" className="campo w-auto py-1.5 font-normal" value={e.fecha_programada}
                      onChange={(ev) => ev.target.value && cambiar.mutate({ id: e.id, cambios: { fecha_programada: ev.target.value } })} />
                  </label>
                </div>
              )}
            </li>
          )
        })}
        {!isLoading && data.length === 0 && <li className="text-cafe/70">No hay entregas pendientes.</li>}
      </ul>
    </div>
  )
}
