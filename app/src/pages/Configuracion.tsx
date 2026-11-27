import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/datos'

const NUMEROS: [string, string][] = [
  ['rebaja_fija_bs', 'Rebaja sin permiso, por producto (Bs)'],
  ['rebaja_maxima_bs', 'Rebaja máxima con permiso de la dueña (Bs)'],
  ['a_cuenta_minimo_bs', 'A cuenta mínimo del crédito (Bs)'],
  ['max_productos_credito_fijo', 'Productos a crédito: cliente fijo'],
  ['max_productos_credito_normal', 'Productos a crédito: demás clientes'],
  ['horas_cambio', 'Horas para cambiar un producto'],
  ['dias_por_vencer', 'Avisar cuota "por vencer" (días antes)'],
  ['dias_apartado', 'Días que dura un apartado'],
]
const MARCAS = ['productos', 'fecha', 'cliente', 'ci', 'celular', 'total', 'a_cuenta', 'saldo', 'numero_cuotas', 'modalidad', 'cuota', 'primera_cuota', 'contrato']

/** Configuración (solo la dueña): datos de la tienda, contrato y límites. */
export default function Configuracion() {
  const qc = useQueryClient()
  const { data } = useQuery({
    queryKey: ['configuracion-completa'],
    queryFn: async () => Object.fromEntries(((await supabase.from('configuracion').select('clave, valor')).data ?? []).map((r) => [r.clave, r.valor])) as Record<string, any>,
  })
  const [tienda, setTienda] = useState({ nombre: '', razon: '', direccion: '', ciudad: '', telefonos: '', propietario: '', lema: '' })
  const [plantilla, setPlantilla] = useState('')
  const [clausula, setClausula] = useState('')
  const [nums, setNums] = useState<Record<string, string>>({})
  const [ok, setOk] = useState(false)

  useEffect(() => {
    if (!data) return
    const t = data.tienda ?? {}
    setTienda({ nombre: t.nombre ?? '', razon: t.razon ?? '', direccion: t.direccion ?? '', ciudad: t.ciudad ?? '', telefonos: (t.telefonos ?? []).join(', '), propietario: t.propietario ?? '', lema: t.lema ?? '' })
    setPlantilla(String(data.plantilla_contrato ?? '')); setClausula(String(data.clausula_contrato ?? ''))
    setNums(Object.fromEntries(NUMEROS.map(([k]) => [k, String(data[k] ?? '')])))
  }, [data])

  const guardar = useMutation({
    mutationFn: async () => {
      const filas: { clave: string; valor: unknown }[] = [
        { clave: 'tienda', valor: { ...tienda, telefonos: tienda.telefonos.split(/[,\-\s]+/).filter(Boolean) } },
        { clave: 'plantilla_contrato', valor: plantilla },
        { clave: 'clausula_contrato', valor: clausula },
        ...NUMEROS.filter(([k]) => nums[k] !== '').map(([k]) => ({ clave: k, valor: Number(nums[k]) })),
      ]
      for (const f of filas) {
        const { error } = await supabase.from('configuracion').upsert({ ...f, actualizado_en: new Date().toISOString() })
        if (error) throw error
      }
    },
    onSuccess: () => { setOk(true); ['configuracion-completa', 'config', 'tienda'].forEach((k) => qc.invalidateQueries({ queryKey: [k] })) },
  })

  if (!data) return <p>Cargando…</p>
  const T = (k: keyof typeof tienda, t: string) => (
    <label className="text-sm">{t}<input className="campo mt-1" value={tienda[k]} onChange={(e) => { setOk(false); setTienda({ ...tienda, [k]: e.target.value }) }} /></label>
  )
  return (
    <div className="flex flex-col gap-4">
      <h1 className="titulo">Configuración</h1>
      <section className="tarjeta grid gap-3 sm:grid-cols-2">
        <h2 className="font-extrabold text-verde sm:col-span-2">Datos de la tienda (salen en el contrato y los recibos)</h2>
        {T('nombre', 'Nombre')}{T('razon', 'Razón social')}{T('direccion', 'Dirección')}{T('ciudad', 'Ciudad')}
        {T('telefonos', 'Celulares (separados por coma)')}{T('propietario', 'Propietario (firma "Entregué conforme")')}
      </section>
      <section className="tarjeta">
        <h2 className="font-extrabold text-verde">Texto del contrato</h2>
        <p className="mb-2 text-sm">Las palabras entre llaves se reemplazan con los datos del crédito: {MARCAS.map((m) => <code key={m} className="mr-1 rounded bg-crema px-1">{`{{${m}}}`}</code>)}</p>
        <textarea rows={6} className="campo" value={plantilla} onChange={(e) => { setOk(false); setPlantilla(e.target.value) }} />
        <label className="mt-3 block text-sm">Cláusula final<textarea rows={2} className="campo mt-1" value={clausula} onChange={(e) => { setOk(false); setClausula(e.target.value) }} /></label>
      </section>
      <section className="tarjeta grid gap-3 sm:grid-cols-2">
        <h2 className="font-extrabold text-verde sm:col-span-2">Reglas y límites</h2>
        {NUMEROS.map(([k, t]) => (
          <label key={k} className="text-sm">{t}<input type="number" min={0} className="campo mt-1" value={nums[k] ?? ''} onChange={(e) => { setOk(false); setNums({ ...nums, [k]: e.target.value }) }} /></label>
        ))}
      </section>
      {guardar.error && <p className="text-sm font-bold text-[#A3262A]">{mensajeError(guardar.error)}</p>}
      {ok && <p className="rounded-xl bg-neblina px-3 py-2 font-bold text-verde">Cambios guardados.</p>}
      <button className="btn-principal self-start" disabled={guardar.isPending} onClick={() => guardar.mutate()}>Guardar configuración</button>
    </div>
  )
}
