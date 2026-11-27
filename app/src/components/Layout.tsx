import { NavLink, Outlet } from 'react-router-dom'
import { useAuth, NOMBRE_ROL, type Rol } from '../lib/auth'
import { Logo } from './Logo'
import { Icono, type NombreIcono } from './Iconos'

type Item = { a: string; texto: string; icono: NombreIcono; roles?: Rol[] }

// Computadora: menú lateral como en la pantalla de ejemplo de la marca.
const MENU_LATERAL: Item[] = [
  { a: '/', texto: 'Inicio', icono: 'inicio' },
  { a: '/ventas', texto: 'Ventas', icono: 'vender' },
  { a: '/apartados', texto: 'Apartados', icono: 'apartados' },
  { a: '/entregas', texto: 'Entregas', icono: 'entregas' },
  { a: '/cobrar', texto: 'Créditos', icono: 'cobrar' },
  { a: '/clientes', texto: 'Clientes', icono: 'clientes' },
  { a: '/stock', texto: 'Inventario', icono: 'stock' },
  { a: '/proveedores', texto: 'Proveedores', icono: 'proveedores', roles: ['propietario', 'encargado'] },
  { a: '/caja', texto: 'Caja', icono: 'caja', roles: ['propietario', 'encargado'] },
  { a: '/reportes', texto: 'Reportes', icono: 'reportes', roles: ['propietario', 'encargado'] },
  { a: '/usuarios', texto: 'Usuarios', icono: 'usuarios', roles: ['propietario'] },
  { a: '/configuracion', texto: 'Configuración', icono: 'configuracion', roles: ['propietario'] },
]

// Celular: 5 pestañas fijas abajo.
const PESTANAS: Item[] = [
  { a: '/', texto: 'Inicio', icono: 'inicio' },
  { a: '/stock', texto: 'Stock', icono: 'stock' },
  { a: '/vender', texto: 'Vender', icono: 'vender' },
  { a: '/cobrar', texto: 'Cobrar', icono: 'cobrar' },
  { a: '/mas', texto: 'Más', icono: 'mas' },
]

export function Layout() {
  const { perfil, salir } = useAuth()
  const visibles = MENU_LATERAL.filter((i) => !i.roles || (perfil && i.roles.includes(perfil.rol)))

  return (
    <div className="flex h-full">
      {/* Menú lateral (computadora) */}
      <aside className="hidden w-64 shrink-0 flex-col bg-verde px-4 py-6 lg:flex">
        <div className="px-2"><Logo sobreVerde /></div>
        <nav className="mt-8 flex flex-1 flex-col gap-1">
          {visibles.map((i) => (
            <NavLink key={i.a} to={i.a} end={i.a === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 font-bold transition ${
                  isActive ? 'bg-dorado text-verde' : 'text-crema/90 hover:bg-white/10'}`}>
              <Icono nombre={i.icono} />{i.texto}
            </NavLink>
          ))}
        </nav>
        <div className="mt-4 rounded-xl bg-white/10 p-3 text-crema">
          <p className="font-bold leading-tight">{perfil?.nombre}</p>
          <p className="text-sm text-neblina">{perfil && NOMBRE_ROL[perfil.rol]}</p>
          <button onClick={salir} className="mt-2 flex items-center gap-2 text-sm font-bold text-[#F2C76E] hover:underline">
            <Icono nombre="salir" className="h-4 w-4" />Cerrar sesión
          </button>
        </div>
      </aside>

      {/* Contenido */}
      <main className="flex-1 overflow-y-auto pb-24 lg:pb-0">
        <header className="sticky top-0 z-10 flex items-center justify-between bg-verde px-4 py-3 lg:hidden">
          <Logo sobreVerde />
        </header>
        <div className="mx-auto max-w-6xl p-4 lg:p-8">
          <Outlet />
        </div>
      </main>

      {/* Pestañas (celular) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-arena bg-white pb-[env(safe-area-inset-bottom)] lg:hidden">
        {PESTANAS.map((i) => (
          <NavLink key={i.a} to={i.a} end={i.a === '/'}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-2 text-xs font-bold ${isActive ? 'text-terracota' : 'text-verde/70'}`}>
            <Icono nombre={i.icono} className="h-6 w-6" />{i.texto}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
