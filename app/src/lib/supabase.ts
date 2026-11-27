import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

if (!url || !key) {
  throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_PUBLISHABLE_KEY (copia .env.example a .env)')
}

// La sesión queda guardada en el dispositivo hasta cerrar sesión.
export const supabase = createClient(url, key, {
  auth: { persistSession: true, autoRefreshToken: true },
})
