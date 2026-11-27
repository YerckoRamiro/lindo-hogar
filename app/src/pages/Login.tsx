import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { Simbolo } from '../components/Logo'

export default function Login() {
  const [modo, setModo] = useState<'ingresar' | 'registro'>('ingresar')
  const [nombre, setNombre] = useState('')
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [error, setError] = useState('')
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setError(''); setAviso(''); setEnviando(true)
    if (modo === 'ingresar') {
      const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
      if (error) setError(error.message.includes('Invalid') ? 'Correo o contraseña incorrectos.' :
        error.message.includes('confirm') ? 'Primero confirma tu correo con el enlace que te enviamos.' : error.message)
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: correo.trim(), password: clave,
        options: { data: { nombre: nombre.trim() }, emailRedirectTo: window.location.origin },
      })
      if (error) setError(error.message.includes('Password') ? 'La contraseña debe tener al menos 6 caracteres.' : error.message)
      else if (!data.session) setAviso('Te enviamos un correo. Abre el enlace para confirmar tu cuenta y luego ingresa.')
    }
    setEnviando(false)
  }

  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <section className="hidden flex-col items-center justify-center bg-verde p-10 text-center lg:flex">
        <Simbolo claro className="h-28 w-auto" />
        <h1 className="mt-6 text-5xl font-black"><span className="text-[#F2C76E]">Lindo</span> <span className="text-crema">Hogar</span></h1>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.2em] text-neblina">Comodidad y calidad para tu hogar</p>
        <p className="mt-4 text-sm font-bold tracking-widest text-dorado">RIBERALTA · BENI</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <form onSubmit={enviar} className="w-full max-w-sm">
          <div className="mb-8 flex flex-col items-center lg:hidden">
            <Simbolo className="h-16 w-auto" />
            <p className="mt-2 text-3xl font-black"><span className="text-terracota">Lindo</span> <span className="text-verde">Hogar</span></p>
          </div>
          <h2 className="titulo">{modo === 'ingresar' ? 'Iniciar sesión' : 'Crear cuenta'}</h2>
          <p className="mb-6 text-sm text-cafe/70">
            {modo === 'ingresar' ? 'Ingresa con tu correo y contraseña.' : 'La dueña activará tu cuenta y te asignará un rol.'}
          </p>

          {modo === 'registro' && (
            <div className="mb-4">
              <label className="etiqueta" htmlFor="nombre">Nombre y apellido</label>
              <input id="nombre" className="campo" required value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Lidia Rojas" />
            </div>
          )}
          <div className="mb-4">
            <label className="etiqueta" htmlFor="correo">Correo</label>
            <input id="correo" type="email" autoComplete="email" className="campo" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="nombre@correo.com" />
          </div>
          <div className="mb-6">
            <label className="etiqueta" htmlFor="clave">Contraseña</label>
            <input id="clave" type="password" autoComplete={modo === 'ingresar' ? 'current-password' : 'new-password'} minLength={6} className="campo" required value={clave} onChange={(e) => setClave(e.target.value)} />
          </div>

          {error && <p className="mb-4 rounded-xl bg-[#F8DADA] px-3 py-2 text-sm font-bold text-[#A3262A]">{error}</p>}
          {aviso && <p className="mb-4 rounded-xl bg-neblina px-3 py-2 text-sm font-bold text-verde">{aviso}</p>}

          <button className="btn-principal w-full" disabled={enviando}>
            {enviando ? 'Un momento…' : modo === 'ingresar' ? 'Ingresar' : 'Crear cuenta'}
          </button>
          <button type="button" className="mt-4 w-full text-sm font-bold text-verde hover:underline"
            onClick={() => { setModo(modo === 'ingresar' ? 'registro' : 'ingresar'); setError(''); setAviso('') }}>
            {modo === 'ingresar' ? '¿Eres nuevo? Crear cuenta' : 'Ya tengo cuenta'}
          </button>
        </form>
      </section>
    </div>
  )
}
