import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { mensajeError } from '../lib/datos'

export type Garante = { id: number; ci: string; nombre: string; celular: string }

/** Busca el garante por CI; si no existe, lo registra (CI, celular y domicilio obligatorios, RN-55). */
export function GaranteCampo({ valor, onCambio }: { valor: Garante | null; onCambio: (g: Garante | null) => void }) {
  const [ci, setCi] = useState('')
  const [nuevo, setNuevo] = useState(false)
  const [f, setF] = useState({ nombre: '', celular: '', direccion: '', empleador: '' })
  const [error, setError] = useState('')

  if (valor) {
    return (
      <div className="flex items-center justify-between rounded-xl bg-neblina px-3 py-2">
        <span><b>{valor.nombre}</b> · CI {valor.ci} · {valor.celular}</span>
        <button type="button" className="text-sm font-bold text-terracota" onClick={() => onCambio(null)}>Quitar</button>
      </div>
    )
  }

  async function buscar() {
    setError('')
    const { data, error } = await supabase.from('garantes').select('id, ci, nombre, celular').eq('ci', ci.trim()).maybeSingle()
    if (error) return setError(mensajeError(error))
    if (data) onCambio(data as Garante); else setNuevo(true)
  }
  async function crear() {
    setError('')
    const { data, error } = await supabase.from('garantes')
      .insert({ ci: ci.trim(), ...f, empleador: f.empleador || null }).select('id, ci, nombre, celular').single()
    if (error) return setError(mensajeError(error))
    onCambio(data as Garante); setNuevo(false)
  }

  return (
    <div>
      <div className="flex gap-2">
        <input className="campo" placeholder="CI del garante" value={ci} onChange={(e) => { setCi(e.target.value); setNuevo(false) }} />
        <button type="button" className="btn-borde shrink-0" disabled={!ci.trim()} onClick={buscar}>Buscar</button>
      </div>
      {nuevo && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <p className="text-sm sm:col-span-2">No está registrado. Completa sus datos:</p>
          <input className="campo" placeholder="Nombre completo *" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
          <input className="campo" placeholder="Celular *" value={f.celular} onChange={(e) => setF({ ...f, celular: e.target.value })} />
          <input className="campo" placeholder="Dirección de domicilio *" value={f.direccion} onChange={(e) => setF({ ...f, direccion: e.target.value })} />
          <input className="campo" placeholder="Empleador" value={f.empleador} onChange={(e) => setF({ ...f, empleador: e.target.value })} />
          <button type="button" className="btn-secundario sm:col-span-2" disabled={!f.nombre || !f.celular || !f.direccion} onClick={crear}>Registrar garante</button>
        </div>
      )}
      {error && <p className="mt-2 text-sm font-bold text-[#A3262A]">{error}</p>}
    </div>
  )
}
