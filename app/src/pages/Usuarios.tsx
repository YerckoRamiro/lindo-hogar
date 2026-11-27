import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth, NOMBRE_ROL, type Perfil, type Rol } from '../lib/auth'

export default function Usuarios() {
  const { perfil: yo } = useAuth()
  const qc = useQueryClient()
  const { data = [], isLoading } = useQuery({
    queryKey: ['perfiles'],
    queryFn: async () => {
      const { data, error } = await supabase.from('perfiles').select('id, nombre, rol, activo').order('creado_en')
      if (error) throw error
      return data as Perfil[]
    },
  })
  const cambiar = useMutation({
    mutationFn: async (p: Partial<Perfil> & { id: string }) => {
      const { id, ...cambios } = p
      const { error } = await supabase.from('perfiles').update(cambios).eq('id', id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['perfiles'] }),
  })

  return (
    <div>
      <h1 className="titulo">Usuarios</h1>
      <p className="text-cafe/70">Quien crea una cuenta queda pendiente hasta que la actives y le asignes un rol.</p>
      {isLoading && <p className="mt-4">Cargando…</p>}
      {cambiar.error && <p className="mt-4 text-[#A3262A]">No se pudo guardar el cambio.</p>}
      <ul className="mt-4 flex flex-col gap-3">
        {data.map((u) => {
          const soyYo = u.id === yo?.id
          return (
            <li key={u.id} className="tarjeta flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="font-extrabold text-verde">{u.nombre}{soyYo && ' (tú)'}</p>
                <span className={u.activo ? 'chip-al-dia' : 'chip-por-vencer'}>{u.activo ? 'Activo' : 'Pendiente'}</span>
              </div>
              <div className="flex items-center gap-2">
                <select className="campo w-auto" value={u.rol} disabled={soyYo || cambiar.isPending}
                  onChange={(e) => cambiar.mutate({ id: u.id, rol: e.target.value as Rol })}>
                  {(Object.keys(NOMBRE_ROL) as Rol[]).map((r) => <option key={r} value={r}>{NOMBRE_ROL[r]}</option>)}
                </select>
                {!soyYo && (
                  <button className={u.activo ? 'btn-borde' : 'btn-secundario'} disabled={cambiar.isPending}
                    onClick={() => cambiar.mutate({ id: u.id, activo: !u.activo })}>
                    {u.activo ? 'Desactivar' : 'Activar'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
