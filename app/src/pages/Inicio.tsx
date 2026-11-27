import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth, NOMBRE_ROL } from '../lib/auth'

function useResumen() {
  return useQuery({
    queryKey: ['resumen-inicio'],
    queryFn: async () => {
      const [stock, reponer, cartera] = await Promise.all([
        supabase.from('v_stock').select('disponible'),
        supabase.from('v_por_reponer').select('variante_id, producto, color, disponible'),
        supabase.from('v_cartera').select('estado_cobranza'),
      ])
      if (stock.error) throw stock.error
      const estados = (cartera.data ?? []).map((c) => c.estado_cobranza as string)
      return {
        unidades: (stock.data ?? []).reduce((s, r) => s + Number(r.disponible), 0),
        variantes: stock.data?.length ?? 0,
        reponer: reponer.data ?? [],
        alDia: estados.filter((e) => e === 'al_dia').length,
        porVencer: estados.filter((e) => e === 'por_vencer').length,
        atrasados: estados.filter((e) => e === 'con_atraso' || e === 'vencido').length,
      }
    },
  })
}

export default function Inicio() {
  const { perfil } = useAuth()
  const { data, isLoading, error } = useResumen()

  return (
    <div>
      <h1 className="titulo">Hola, {perfil?.nombre.split(' ')[0]}</h1>
      <p className="text-cafe/70">{perfil && NOMBRE_ROL[perfil.rol]} · Lindo Hogar</p>

      {error && <p className="mt-4 text-[#A3262A]">No se pudo cargar el resumen.</p>}

      <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Créditos</h2>
      <div className="grid grid-cols-3 gap-3">
        <Resumen texto="Al día" valor={data?.alDia} color="text-verde" cargando={isLoading} />
        <Resumen texto="Por vencer" valor={data?.porVencer} color="text-dorado-oscuro" cargando={isLoading} />
        <Resumen texto="Atrasados" valor={data?.atrasados} color="text-[#A3262A]" cargando={isLoading} />
      </div>

      <h2 className="mt-6 mb-2 text-sm font-extrabold uppercase tracking-widest text-cafe/70">Inventario</h2>
      <div className="grid grid-cols-2 gap-3">
        <Resumen texto="Unidades disponibles" valor={data?.unidades} color="text-verde" cargando={isLoading} />
        <Resumen texto="Por reponer" valor={data?.reponer.length} color="text-terracota" cargando={isLoading} />
      </div>

      {!!data?.reponer.length && (
        <div className="tarjeta mt-3">
          <p className="mb-2 font-extrabold text-verde">Falta reponer</p>
          <ul className="divide-y divide-arena">
            {data.reponer.map((r) => (
              <li key={r.variante_id} className="flex justify-between py-2">
                <span>{r.producto}{r.color ? ` · ${r.color}` : ''}</span>
                <span className="font-bold text-terracota">{r.disponible} disp.</span>
              </li>
            ))}
          </ul>
          <Link to="/stock" className="mt-3 inline-block text-sm font-bold text-verde hover:underline">Ver inventario →</Link>
        </div>
      )}
    </div>
  )
}

function Resumen({ texto, valor, color, cargando }: { texto: string; valor?: number; color: string; cargando: boolean }) {
  return (
    <div className="rounded-2xl bg-white p-4 ring-1 ring-arena">
      <p className="text-sm text-cafe/80">{texto}</p>
      <p className={`mt-1 text-3xl font-black ${color}`}>{cargando ? '…' : valor ?? 0}</p>
    </div>
  )
}
