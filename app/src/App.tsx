import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import { Simbolo } from './components/Logo'
import Login from './pages/Login'
import Pendiente from './pages/Pendiente'
import Inicio from './pages/Inicio'
import Stock from './pages/Stock'
import Usuarios from './pages/Usuarios'
import Mas from './pages/Mas'
import Vender from './pages/Vender'
import Cobrar, { CreditoDetalle } from './pages/Cobrar'
import Clientes, { ClienteDetalle } from './pages/Clientes'
import Proximamente from './pages/Proximamente'

export default function App() {
  const { session, perfil, cargando } = useAuth()

  if (cargando) {
    return (
      <div className="grid h-full place-items-center bg-verde">
        <Simbolo claro className="h-16 w-auto animate-pulse" />
      </div>
    )
  }
  if (!session) return <Login />
  if (!perfil || !perfil.activo) return <Pendiente />

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="stock" element={<Stock />} />
        <Route path="vender" element={<Vender />} />
        <Route path="cobrar" element={<Cobrar />} />
        <Route path="cobrar/:id" element={<CreditoDetalle />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/:id" element={<ClienteDetalle />} />
        <Route path="caja" element={<Proximamente titulo="Caja" detalle="Cobros del día por efectivo, QR y transferencia." etapa={3} />} />
        <Route path="reportes" element={<Proximamente titulo="Reportes" detalle="Cartera, ventas y stock." etapa={3} />} />
        <Route path="usuarios" element={perfil.rol === 'propietario' ? <Usuarios /> : <Navigate to="/" />} />
        <Route path="mas" element={<Mas />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  )
}
