import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './supabase'

export type Rol = 'propietario' | 'encargado' | 'vendedor'
export type Perfil = { id: string; nombre: string; rol: Rol; activo: boolean }

type AuthCtx = {
  session: Session | null
  perfil: Perfil | null
  cargando: boolean
  salir: () => Promise<void>
  recargarPerfil: () => Promise<void>
  /** Llegó desde el enlace de "Olvidé mi contraseña": hay que pedir la nueva. */
  recuperando: boolean
  terminarRecuperacion: () => void
}

// Se lee antes de que Supabase limpie la dirección (#...type=recovery).
const enlaceRecuperacion = typeof window !== 'undefined' && /type=recovery/.test(window.location.hash)

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [perfil, setPerfil] = useState<Perfil | null>(null)
  const [cargando, setCargando] = useState(true)
  const [recuperando, setRecuperando] = useState(enlaceRecuperacion)

  async function cargarPerfil(s: Session | null) {
    if (!s) { setPerfil(null); return }
    const { data } = await supabase
      .from('perfiles').select('id, nombre, rol, activo').eq('id', s.user.id).maybeSingle()
    setPerfil((data as Perfil) ?? null)
  }

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session)
      await cargarPerfil(data.session)
      setCargando(false)
    })
    const { data: sub } = supabase.auth.onAuthStateChange((evento, s) => {
      if (evento === 'PASSWORD_RECOVERY') setRecuperando(true)
      setSession(s)
      // Se difiere para no bloquear el callback de Supabase.
      setTimeout(() => { void cargarPerfil(s) }, 0)
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const valor: AuthCtx = {
    session, perfil, cargando,
    salir: async () => { await supabase.auth.signOut() },
    recargarPerfil: () => cargarPerfil(session),
    recuperando,
    terminarRecuperacion: () => setRecuperando(false),
  }
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth fuera de AuthProvider')
  return c
}

export const NOMBRE_ROL: Record<Rol, string> = {
  propietario: 'Dueña',
  encargado: 'Encargado',
  vendedor: 'Vendedor',
}
