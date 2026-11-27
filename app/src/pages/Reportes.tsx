import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs } from '../lib/format'
import { MEDIOS, hoyISO, mensajeError, type MedioPago } from '../lib/datos'

type Reporte = {
  num_ventas: number; total_contado: number; total_credito: number; rebajas: number; ganancia: number | null
  top: { producto: string; unidades: number; monto: number }[]; cobrado: Partial<Record<MedioPago, number>>
  cartera: { creditos: number; saldo: number; atrasados: number }; valor_inventario: number | null
}

export default function Reportes() {
  const [desde, setDesde] = useState(hoyISO().slice(0, 8) + '01')
  const [hasta, setHasta] = useState(hoyISO())
  const { data: r, isLoading, error } = useQuery({
    queryKey: ['reporte', desde, hasta],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('reporte_ventas', { p_desde: desde, p_hasta: hasta })
      if (error) throw error
      return data as Reporte
    },
  })
  const cobrado = r ? Object.values(r.cobrado).reduce((s, v) => s + Number(v ?? 0), 0) : 0

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="titulo">Reportes</h1>
        <div className="flex gap-2">
          <label className="text-sm">Desde<input type="date" className="campo mt-1" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
          <label className="text-sm">Hasta<input type="date" className="campo mt-1" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        </div>
      </div>
      {isLoading && <p className="mt-4">Cargando…</p>}
      {error && <p className="mt-4 text-[#A3262A]">{mensajeError(error)}</p>}
      {r && (
        <>
          <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Ventas del período</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Cifra t="N° de ventas" v={String(r.num_ventas)} />
            <Cifra t="Al contado" v={formatoBs(r.total_contado)} />
            <Cifra t="A crédito" v={formatoBs(r.total_credito)} />
            <Cifra t="Rebajas dadas" v={formatoBs(r.rebajas)} />
            {r.ganancia !== null && <Cifra t="Ganancia (precio − costo)" v={formatoBs(r.ganancia)} fuerte />}
          </div>

          <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Dinero cobrado</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {(Object.keys(MEDIOS) as MedioPago[]).map((m) => <Cifra key={m} t={MEDIOS[m]} v={formatoBs(r.cobrado[m] ?? 0)} />)}
            <Cifra t="Total cobrado" v={formatoBs(cobrado)} fuerte />
          </div>

          <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Hoy</h2>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Cifra t="Créditos activos" v={String(r.cartera.creditos)} />
            <Cifra t="Por cobrar" v={formatoBs(r.cartera.saldo)} fuerte />
            <Cifra t="Créditos atrasados" v={String(r.cartera.atrasados)} />
            {r.valor_inventario !== null && <Cifra t="Inventario (a costo)" v={formatoBs(r.valor_inventario)} />}
          </div>

          <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Lo más vendido</h2>
          <div className="overflow-x-auto rounded-2xl bg-white ring-1 ring-arena">
            <table className="w-full text-sm">
              <thead className="bg-crema text-xs font-extrabold uppercase tracking-widest"><tr><th className="p-2 text-left">Producto</th><th className="p-2">Unidades</th><th className="p-2 text-right">Monto</th></tr></thead>
              <tbody className="divide-y divide-arena">
                {r.top.map((t) => <tr key={t.producto}><td className="p-2 font-bold text-verde">{t.producto}</td><td className="p-2 text-center">{t.unidades}</td><td className="p-2 text-right">{formatoBs(t.monto)}</td></tr>)}
                {r.top.length === 0 && <tr><td colSpan={3} className="p-3 text-cafe/70">Sin ventas en el período.</td></tr>}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}

function Cifra({ t, v, fuerte }: { t: string; v: string; fuerte?: boolean }) {
  return <div className="rounded-2xl bg-white p-4 ring-1 ring-arena"><p className="text-sm">{t}</p><p className={`mt-1 text-xl font-black ${fuerte ? 'text-terracota' : 'text-verde'}`}>{v}</p></div>
}
