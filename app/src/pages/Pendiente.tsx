import { useAuth } from '../lib/auth'
import { Simbolo } from '../components/Logo'

export default function Pendiente() {
  const { salir, recargarPerfil } = useAuth()
  return (
    <div className="grid h-full place-items-center p-6 text-center">
      <div className="max-w-sm">
        <Simbolo className="mx-auto h-16 w-auto" />
        <h1 className="titulo mt-4">Cuenta pendiente de activar</h1>
        <p className="mt-2 text-cafe/80">Pide a la dueña que active tu cuenta en <b>Usuarios</b> y te asigne un rol.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button className="btn-secundario" onClick={recargarPerfil}>Ya me activaron</button>
          <button className="btn-borde" onClick={salir}>Salir</button>
        </div>
      </div>
    </div>
  )
}
