import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { Simbolo } from '../components/Logo'
import { mensajeError } from '../lib/datos'

/** Se abre desde el enlace de "Olvidé mi contraseña" que llega al correo. */
export default function NuevaClave() {
  const { terminarRecuperacion } = useAuth()
  const [clave, setClave] = useState('')
  const [repetir, setRepetir] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setError('')
    if (clave.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    if (clave !== repetir) return setError('Las dos contraseñas no son iguales.')
    setEnviando(true)
    const { error } = await supabase.auth.updateUser({ password: clave })
    setEnviando(false)
    if (error) setError(mensajeError(error))
    else terminarRecuperacion()
  }

  return (
    <div className="grid h-full place-items-center p-6">
      <form onSubmit={guardar} className="w-full max-w-sm">
        <Simbolo className="mx-auto mb-4 h-16 w-auto" />
        <h1 className="titulo">Contraseña nueva</h1>
        <p className="mb-6 text-sm text-cafe/70">Escríbela dos veces. Desde ahora entrarás con ella.</p>
        <label className="etiqueta mb-4">Contraseña nueva
          <input type="password" autoComplete="new-password" minLength={6} required className="campo mt-1 font-normal" value={clave} onChange={(e) => setClave(e.target.value)} />
        </label>
        <label className="etiqueta mb-6">Repítela
          <input type="password" autoComplete="new-password" minLength={6} required className="campo mt-1 font-normal" value={repetir} onChange={(e) => setRepetir(e.target.value)} />
        </label>
        {error && <p className="mb-4 rounded-xl bg-[#F8DADA] px-3 py-2 text-sm font-bold text-[#A3262A]">{error}</p>}
        <button className="btn-principal w-full" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar contraseña'}</button>
      </form>
    </div>
  )
}
