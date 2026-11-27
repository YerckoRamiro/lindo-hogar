import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { formatoBs } from '../lib/format'
import { MEDIOS, hoyISO, sumarDias, type MedioPago } from '../lib/datos'

/** Caja del día: cobros por efectivo, QR y transferencia (⚠ SUPUESTO — revisar). */
export default function Caja() {
  const [dia, setDia] = useState(hoyISO())
  const { data = [], isLoading } = useQuery({
    queryKey: ['caja', dia],
    queryFn: async () => {
      // Bolivia: UTC−4 todo el año
      const { data, error } = await supabase.from('v_caja').select('*')
        .gte('fecha', `${dia}T00:00:00-04:00`).lt('fecha', `${sumarDias(dia, 1)}T00:00:00-04:00`).order('fecha')
      if (error) throw error
      return data as { fecha: string; concepto: string; referencia: string; medio_pago: MedioPago; monto: number }[]
    },
  })
  const por = (m: MedioPago) => data.filter((r) => r.medio_pago === m && Number(r.monto) > 0).reduce((s, r) => s + Number(r.monto), 0)
  const ingresos = data.filter((r) => Number(r.monto) > 0).reduce((s, r) => s + Number(r.monto), 0)
  const egresos = data.filter((r) => Number(r.monto) < 0).reduce((s, r) => s + Number(r.monto), 0)
  const hora = (f: string) => new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', hour: '2-digit', minute: '2-digit' }).format(new Date(f))

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="titulo">Caja</h1>
        <input type="date" className="campo w-auto" value={dia} onChange={(e) => setDia(e.target.value)} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(Object.keys(MEDIOS) as MedioPago[]).map((m) => (
          <div key={m} className="rounded-2xl bg-white p-4 ring-1 ring-arena"><p className="text-sm">{MEDIOS[m]}</p><p className="mt-1 text-2xl font-black text-verde">{formatoBs(por(m))}</p></div>
        ))}
        <div className="rounded-2xl bg-verde p-4 text-crema"><p className="text-sm">Total cobrado</p><p className="mt-1 text-2xl font-black text-[#F2C76E]">{formatoBs(ingresos)}</p></div>
      </div>
      {egresos < 0 && <p className="mt-2 text-sm">Pagado a proveedores: <b className="text-terracota">{formatoBs(-egresos)}</b> · Neto: <b>{formatoBs(ingresos + egresos)}</b></p>}
      {isLoading && <p className="mt-4">Cargando…</p>}
      <ul className="mt-4 divide-y divide-arena rounded-2xl bg-white ring-1 ring-arena">
        {data.map((r, i) => (
          <li key={i} className="flex items-center justify-between gap-3 px-4 py-2.5">
            <span><b className="text-verde">{r.concepto}</b><span className="block text-sm">{hora(r.fecha)} · {r.referencia} · {MEDIOS[r.medio_pago]}</span></span>
            <b className={Number(r.monto) < 0 ? 'text-terracota' : ''}>{formatoBs(r.monto)}</b>
          </li>
        ))}
        {!isLoading && data.length === 0 && <li className="px-4 py-3 text-cafe/70">Sin movimientos este día.</li>}
      </ul>
    </div>
  )
}
