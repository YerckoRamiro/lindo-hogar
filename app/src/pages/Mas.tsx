import { Link } from 'react-router-dom'
import { useAuth, NOMBRE_ROL, type Rol } from '../lib/auth'
import { Icono, type NombreIcono } from '../components/Iconos'

const OPCIONES: { a: string; texto: string; icono: NombreIcono; roles?: Rol[] }[] = [
  { a: '/ventas', texto: 'Historial de ventas', icono: 'vender' },
  { a: '/apartados', texto: 'Apartados', icono: 'apartados' },
  { a: '/entregas', texto: 'Entregas', icono: 'entregas' },
  { a: '/clientes', texto: 'Clientes', icono: 'clientes' },
  { a: '/proveedores', texto: 'Proveedores y pedidos', icono: 'proveedores', roles: ['propietario', 'encargado'] },
  { a: '/caja', texto: 'Caja', icono: 'caja', roles: ['propietario', 'encargado'] },
  { a: '/reportes', texto: 'Reportes', icono: 'reportes', roles: ['propietario', 'encargado'] },
  { a: '/catalogo', texto: 'Catálogo y precios', icono: 'catalogo', roles: ['propietario'] },
  { a: '/conteo', texto: 'Conteo físico', icono: 'conteo', roles: ['propietario', 'encargado'] },
  { a: '/usuarios', texto: 'Usuarios', icono: 'usuarios', roles: ['propietario'] },
  { a: '/configuracion', texto: 'Configuración y contrato', icono: 'configuracion', roles: ['propietario'] },
]

export default function Mas() {
  const { perfil, salir } = useAuth()
  return (
    <div>
      <div className="tarjeta">
        <p className="text-lg font-extrabold text-verde">{perfil?.nombre}</p>
        <p className="text-sm">{perfil && NOMBRE_ROL[perfil.rol]}</p>
      </div>
      <ul className="tarjeta mt-4 divide-y divide-arena p-0">
        {OPCIONES.filter((o) => !o.roles || (perfil && o.roles.includes(perfil.rol))).map((o) => (
          <li key={o.a}>
            <Link to={o.a} className="flex items-center gap-3 p-4 font-bold text-verde">
              <Icono nombre={o.icono} />{o.texto}
            </Link>
          </li>
        ))}
      </ul>
      <button onClick={salir} className="btn-borde mt-6 w-full"><Icono nombre="salir" />Cerrar sesión</button>
    </div>
  )
}
