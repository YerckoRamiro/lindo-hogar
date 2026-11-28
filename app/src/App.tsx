import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './lib/auth'
import { Layout } from './components/Layout'
import { Simbolo } from './components/Logo'
import Login from './pages/Login'
import Pendiente from './pages/Pendiente'
import NuevaClave from './pages/NuevaClave'
import Inicio from './pages/Inicio'
import Stock from './pages/Stock'
import Usuarios from './pages/Usuarios'
import Mas from './pages/Mas'
import Vender from './pages/Vender'
import Cobrar, { CreditoDetalle } from './pages/Cobrar'
import Clientes, { ClienteDetalle } from './pages/Clientes'
import Proveedores from './pages/Proveedores'
import { PedidoDetalle, PedidoNuevo } from './pages/Pedido'
import Catalogo from './pages/Catalogo'
import Conteo from './pages/Conteo'
import Caja from './pages/Caja'
import Reportes from './pages/Reportes'
import Ventas, { VentaDetalle } from './pages/Ventas'
import Apartados from './pages/Apartados'
import Entregas from './pages/Entregas'
import Configuracion from './pages/Configuracion'
import { Contrato, NotaVenta, ReciboApartado, ReciboCredito } from './pages/Imprimir'

export default function App() {
  const { session, perfil, cargando, recuperando } = useAuth()

  if (cargando) {
    return (
      <div className="grid h-full place-items-center bg-verde">
        <Simbolo claro className="h-16 w-auto animate-pulse" />
      </div>
    )
  }
  if (!session) return <Login />
  if (recuperando) return <NuevaClave />
  if (!perfil || !perfil.activo) return <Pendiente />

  const gestion = perfil.rol === 'propietario' || perfil.rol === 'encargado'

  return (
    <Routes>
      {/* Hojas imprimibles, sin menú */}
      <Route path="imprimir/contrato/:id" element={<Contrato />} />
      <Route path="imprimir/recibo/credito/:id" element={<ReciboCredito />} />
      <Route path="imprimir/recibo/apartado/:id" element={<ReciboApartado />} />
      <Route path="imprimir/venta/:id" element={<NotaVenta />} />
      <Route element={<Layout />}>
        <Route index element={<Inicio />} />
        <Route path="stock" element={<Stock />} />
        <Route path="vender" element={<Vender />} />
        <Route path="ventas" element={<Ventas />} />
        <Route path="ventas/:id" element={<VentaDetalle />} />
        <Route path="apartados" element={<Apartados />} />
        <Route path="entregas" element={<Entregas />} />
        <Route path="cobrar" element={<Cobrar />} />
        <Route path="cobrar/:id" element={<CreditoDetalle />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="clientes/:id" element={<ClienteDetalle />} />
        {gestion && <Route path="proveedores" element={<Proveedores />} />}
        {gestion && <Route path="proveedores/pedidos/nuevo" element={<PedidoNuevo />} />}
        {gestion && <Route path="proveedores/pedidos/:id" element={<PedidoDetalle />} />}
        {gestion && <Route path="caja" element={<Caja />} />}
        {gestion && <Route path="reportes" element={<Reportes />} />}
        {gestion && <Route path="conteo" element={<Conteo />} />}
        {perfil.rol === 'propietario' && <Route path="catalogo" element={<Catalogo />} />}
        {perfil.rol === 'propietario' && <Route path="configuracion" element={<Configuracion />} />}
        <Route path="usuarios" element={perfil.rol === 'propietario' ? <Usuarios /> : <Navigate to="/" />} />
        <Route path="mas" element={<Mas />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  )
}
