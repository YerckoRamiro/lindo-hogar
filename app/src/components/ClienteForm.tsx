import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { COLUMNAS_CLIENTE, mensajeError, type Cliente } from '../lib/datos'

type Props = { inicial?: Cliente; onGuardado: (c: Cliente) => void; onCancelar?: () => void }

const VACIO = {
  ci: '', nombre: '', celular: '', direccion: '', nit: '', razon_social: '', ocupacion: '',
  empleador_nombre: '', empleador_telefono: '', empleador_direccion: '',
  referencia_nombre: '', referencia_telefono: '', referencia_parentesco: '', notas: '', es_cliente_fijo: false,
}

export function ClienteForm({ inicial, onGuardado, onCancelar }: Props) {
  const { perfil } = useAuth()
  const puedeMarcarFijo = perfil?.rol === 'propietario' || perfil?.rol === 'encargado'
  const [f, setF] = useState(() => ({ ...VACIO, ...Object.fromEntries(Object.entries(inicial ?? {}).map(([k, v]) => [k, v ?? ''])) }))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value })

  async function guardar(e: FormEvent) {
    e.preventDefault(); setError(''); setGuardando(true)
    const datos: Record<string, unknown> = {}
    for (const k of Object.keys(VACIO)) {
      const v = (f as Record<string, unknown>)[k]
      datos[k] = typeof v === 'string' ? (v.trim() || null) : v
    }
    const q = inicial
      ? supabase.from('clientes').update(datos).eq('id', inicial.id).select(COLUMNAS_CLIENTE).single()
      : supabase.from('clientes').insert(datos).select(COLUMNAS_CLIENTE).single()
    const { data, error } = await q
    setGuardando(false)
    if (error) setError(error.code === '23505' ? 'Ya existe un cliente con ese CI.' : mensajeError(error))
    else onGuardado(data as Cliente)
  }

  const C = (k: keyof typeof VACIO, texto: string, extra: { req?: boolean; tipo?: string; ph?: string } = {}) => (
    <div>
      <label className="etiqueta">{texto}{extra.req && ' *'}</label>
      <input className="campo" type={extra.tipo ?? 'text'} required={extra.req} placeholder={extra.ph}
        value={String((f as Record<string, unknown>)[k] ?? '')} onChange={set(k)} />
    </div>
  )

  return (
    <form onSubmit={guardar} className="flex flex-col gap-5">
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-extrabold text-verde">Datos del cliente</legend>
        {C('nombre', 'Nombre completo', { req: true })}
        {C('ci', 'Carnet (CI)', { req: true })}
        {C('celular', 'Celular', { req: true, tipo: 'tel' })}
        {C('direccion', 'Dirección')}
        {C('nit', 'NIT (para factura)')}
        {C('razon_social', 'Razón social')}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-extrabold text-verde">Familiar de referencia (obligatorio)</legend>
        {C('referencia_nombre', 'Nombre', { req: true })}
        {C('referencia_telefono', 'Teléfono', { req: true, tipo: 'tel' })}
        {C('referencia_parentesco', 'Parentesco', { ph: 'Ej. hermana' })}
      </fieldset>
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 font-extrabold text-verde">Trabajo</legend>
        {C('ocupacion', 'Ocupación')}
        {C('empleador_nombre', 'Empleador')}
        {C('empleador_telefono', 'Teléfono del empleador', { tipo: 'tel' })}
        {C('empleador_direccion', 'Dirección del empleador')}
      </fieldset>
      <div>
        <label className="etiqueta">Notas</label>
        <textarea className="campo" rows={2} value={String(f.notas ?? '')} onChange={set('notas')} />
      </div>
      <label className={`flex items-center gap-2 font-bold ${puedeMarcarFijo ? 'text-verde' : 'text-cafe/50'}`}>
        <input type="checkbox" className="h-5 w-5 accent-terracota" disabled={!puedeMarcarFijo}
          checked={!!f.es_cliente_fijo} onChange={(e) => setF({ ...f, es_cliente_fijo: e.target.checked })} />
        Cliente fijo (viene regularmente; hasta 6 productos a crédito)
      </label>
      {error && <p className="rounded-xl bg-[#F8DADA] px-3 py-2 text-sm font-bold text-[#A3262A]">{error}</p>}
      <div className="flex gap-3">
        <button className="btn-principal" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar cliente'}</button>
        {onCancelar && <button type="button" className="btn-borde" onClick={onCancelar}>Cancelar</button>}
      </div>
    </form>
  )
}
