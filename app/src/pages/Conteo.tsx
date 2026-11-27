import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { formatoFecha, normalizar } from '../lib/format'
import { mensajeError } from '../lib/datos'

/** Conteo físico guiado: el encargado cuenta, la dueña aprueba y el stock se ajusta. */
export default function Conteo() {
  const { perfil } = useAuth()
  const esDuena = perfil?.rol === 'propietario'
  const qc = useQueryClient()
  const [contando, setContando] = useState(false)
  const [ver, setVer] = useState<number | null>(null)

  const { data: conteos = [] } = useQuery({
    queryKey: ['conteos'],
    queryFn: async () => {
      const { data, error } = await supabase.from('conteos_fisicos').select('id, estado, motivo, creado_en, conteo_items(diferencia)').order('creado_en', { ascending: false }).limit(30)
      if (error) throw error
      return data as any[]
    },
  })
  const aprobar = useMutation({
    mutationFn: async (id: number) => { const { error } = await supabase.rpc('aprobar_conteo', { p_conteo_id: id }); if (error) throw error },
    onSuccess: () => ['conteos', 'conteo', 'stock', 'catalogo', 'productos-venta', 'resumen-inicio'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })),
  })

  if (contando) return <NuevoConteo onListo={() => { setContando(false); qc.invalidateQueries({ queryKey: ['conteos'] }) }} onCancelar={() => setContando(false)} />

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Conteo físico</h1>
        <button className="btn-principal" onClick={() => setContando(true)}>+ Nuevo conteo</button>
      </div>
      <p className="text-cafe/70">Cuenta lo que hay en la tienda. Las diferencias se ajustan cuando la dueña aprueba.</p>
      {aprobar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(aprobar.error)}</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {conteos.map((c) => {
          const dif = (c.conteo_items as any[]).filter((i) => i.diferencia !== 0).length
          return (
            <li key={c.id} className="tarjeta">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span><b className="text-verde">Conteo N° {c.id}</b> · {formatoFecha(c.creado_en)} · {c.conteo_items.length} productos · <b className={dif ? 'text-terracota' : ''}>{dif} con diferencia</b></span>
                <span className="flex items-center gap-2">
                  <span className={c.estado === 'aprobado' ? 'chip-al-dia' : 'chip-por-vencer'}>{c.estado === 'aprobado' ? 'Aprobado' : 'Por aprobar'}</span>
                  <button className="text-sm font-bold text-verde hover:underline" onClick={() => setVer(ver === c.id ? null : c.id)}>{ver === c.id ? 'Ocultar' : 'Ver'}</button>
                  {esDuena && c.estado !== 'aprobado' && <button className="btn-secundario" disabled={aprobar.isPending} onClick={() => window.confirm('Se ajustará el stock a lo contado. ¿Aprobar?') && aprobar.mutate(c.id)}>Aprobar y ajustar</button>}
                </span>
              </div>
              {ver === c.id && <DetalleConteo id={c.id} />}
            </li>
          )
        })}
        {conteos.length === 0 && <li className="text-cafe/70">Todavía no hay conteos.</li>}
      </ul>
    </div>
  )
}

function DetalleConteo({ id }: { id: number }) {
  const { data = [] } = useQuery({
    queryKey: ['conteo', id],
    queryFn: async () => ((await supabase.from('conteo_items').select('id, cantidad_sistema, cantidad_contada, diferencia, variantes(color, medida, productos(nombre))').eq('conteo_id', id).order('diferencia')).data ?? []) as any[],
  })
  return (
    <table className="mt-3 w-full text-sm">
      <thead className="bg-crema text-xs font-extrabold uppercase"><tr><th className="p-2 text-left">Producto</th><th className="p-2">Sistema</th><th className="p-2">Contado</th><th className="p-2">Diferencia</th></tr></thead>
      <tbody className="divide-y divide-arena">
        {data.map((i) => (
          <tr key={i.id}><td className="p-2">{[i.variantes?.productos?.nombre, i.variantes?.color, i.variantes?.medida].filter(Boolean).join(' · ')}</td>
            <td className="p-2 text-center">{i.cantidad_sistema}</td><td className="p-2 text-center">{i.cantidad_contada}</td>
            <td className={`p-2 text-center font-bold ${i.diferencia ? 'text-terracota' : 'text-verde'}`}>{i.diferencia > 0 ? '+' : ''}{i.diferencia}</td></tr>
        ))}
      </tbody>
    </table>
  )
}

function NuevoConteo({ onListo, onCancelar }: { onListo: () => void; onCancelar: () => void }) {
  const [q, setQ] = useState('')
  const [contado, setContado] = useState<Record<number, string>>({})
  const { data = [] } = useQuery({
    queryKey: ['stock-conteo'],
    queryFn: async () => ((await supabase.from('v_stock').select('variante_id, producto, color, medida, en_tienda, en_depositos').order('producto')).data ?? []) as any[],
  })
  const t = normalizar(q.trim())
  const filas = useMemo(() => data.filter((r) => !t || normalizar(`${r.producto} ${r.color ?? ''} ${r.medida ?? ''}`).includes(t)), [data, t])
  const llenos = data.filter((r) => contado[r.variante_id] !== undefined && contado[r.variante_id] !== '')
  const guardar = useMutation({
    mutationFn: async () => {
      const { data: ub } = await supabase.from('ubicaciones').select('id').eq('activo', true).order('tipo', { ascending: false }).order('id').limit(1).single()
      const { data: c, error } = await supabase.from('conteos_fisicos').insert({ ubicacion_id: ub!.id, motivo: 'control', estado: 'cerrado', cerrado_en: new Date().toISOString() }).select('id').single()
      if (error) throw error
      const items = llenos.map((r) => ({ conteo_id: c.id, variante_id: r.variante_id, cantidad_sistema: Number(r.en_tienda) + Number(r.en_depositos), cantidad_contada: Number(contado[r.variante_id]) }))
      const res = await supabase.from('conteo_items').insert(items)
      if (res.error) throw res.error
    },
    onSuccess: onListo,
  })
  return (
    <div>
      <h1 className="titulo">Nuevo conteo</h1>
      <p className="text-cafe/70">Escribe cuántas unidades cuentas de cada producto. Lo que dejes vacío no se cuenta.</p>
      <input className="campo mt-4" placeholder="Buscar producto…" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="mt-4 divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {filas.map((r) => {
          const sistema = Number(r.en_tienda) + Number(r.en_depositos)
          const v = contado[r.variante_id] ?? ''
          const dif = v === '' ? null : Number(v) - sistema
          return (
            <li key={r.variante_id} className="flex items-center justify-between gap-3 px-4 py-2">
              <span><b className="text-verde">{r.producto}</b><span className="block text-sm">{[r.color, r.medida].filter(Boolean).join(' · ')} · sistema: {sistema}</span></span>
              <span className="flex items-center gap-2">
                {dif !== null && dif !== 0 && <span className="text-sm font-bold text-terracota">{dif > 0 ? '+' : ''}{dif}</span>}
                <input type="number" min={0} inputMode="numeric" className="campo w-20 text-center" value={v} onChange={(e) => setContado({ ...contado, [r.variante_id]: e.target.value })} />
              </span>
            </li>
          )
        })}
      </ul>
      {guardar.error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      <div className="sticky bottom-20 mt-4 flex gap-3 lg:bottom-4">
        <button className="btn-principal" disabled={!llenos.length || guardar.isPending} onClick={() => guardar.mutate()}>Guardar conteo ({llenos.length})</button>
        <button className="btn-borde" onClick={onCancelar}>Cancelar</button>
      </div>
    </div>
  )
}
