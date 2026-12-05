import { useQuery } from '@tanstack/react-query'
import { supabase } from './supabase'

/** ¿El mensaje dice que no se pudo llegar al servidor (red caída o servidor apagado)? */
export const esErrorDeConexion = (m: string) =>
  /failed to fetch|networkerror|load failed|network request failed|fetch failed|service unavailable|bad gateway|gateway timeout|upstream|project.*paused/i.test(m)

/**
 * Distingue "el equipo no tiene internet" de "el servidor no responde".
 * El navegador sabe si el equipo está sin red (navigator.onLine). Si dice que hay red y aun así falla,
 * el problema es del servidor: por ejemplo, Supabase gratis pausa el proyecto tras 7 días sin uso (05/12/2026).
 */
export const mensajeConexion = (extra = '') =>
  typeof navigator !== 'undefined' && navigator.onLine === false
    ? `Sin conexión a internet. Revisa la señal e intenta de nuevo${extra}.`
    : `No se pudo conectar con el servidor del sistema. Tu internet parece funcionar: espera un momento e intenta de nuevo; si sigue, avisa a quien administra el sistema${extra}.`

/** Mensaje legible de un error de Supabase o de una función SQL. */
export const mensajeError = (e: unknown) => {
  const m = e && typeof e === 'object' && 'message' in e ? String((e as { message: string }).message) : ''
  // Los mensajes técnicos de la base o de la red se traducen a algo que la tienda entienda (revisión 1.0.2)
  if (!m) return 'Ocurrió un error'
  if (esErrorDeConexion(m)) return mensajeConexion('; no se guardó nada')
  if (/jwt expired|invalid jwt|refresh token/i.test(m)) return 'Tu sesión venció. Cierra sesión y vuelve a ingresar.'
  if (/duplicate key/i.test(m)) return /ci/i.test(m) ? 'Ya existe un registro con ese carnet (CI). Búscalo en vez de crearlo de nuevo.' : 'Ese dato ya está registrado.'
  if (/permission denied|row-level security/i.test(m)) return 'No tienes permiso para esta acción.'
  if (/check constraint/i.test(m)) return 'Algún dato no es válido: revisa montos, cantidades y número de cuotas.'
  if (/violates not-null/i.test(m)) return 'Falta llenar un dato obligatorio.'
  return m
}

/** Hoy en Bolivia como aaaa-mm-dd. */
export const hoyISO = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date())

export const sumarDias = (iso: string, dias: number) => {
  const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + dias); return d.toISOString().slice(0, 10)
}
export const sumarMeses = (iso: string, meses: number) => {
  const d = new Date(iso + 'T12:00:00'); d.setMonth(d.getMonth() + meses); return d.toISOString().slice(0, 10)
}

export type Modalidad = 'diaria' | 'semanal' | 'quincenal' | 'mensual'
export const MODALIDADES: Record<Modalidad, string> = { diaria: 'Diaria', semanal: 'Semanal', quincenal: 'Quincenal', mensual: 'Mensual' }
export type MedioPago = 'efectivo' | 'qr' | 'transferencia'
export const MEDIOS: Record<MedioPago, string> = { efectivo: 'Efectivo', qr: 'QR', transferencia: 'Transferencia' }

/** Primera cuota sugerida según la modalidad. */
export const primeraCuotaSugerida = (m: Modalidad) =>
  m === 'diaria' ? sumarDias(hoyISO(), 1) : m === 'semanal' ? sumarDias(hoyISO(), 7)
    : m === 'quincenal' ? sumarDias(hoyISO(), 15) : sumarMeses(hoyISO(), 1)

export type Config = {
  rebaja_fija_bs: number; rebaja_maxima_bs: number; a_cuenta_minimo_bs: number
  max_productos_credito_fijo: number; max_productos_credito_normal: number
  horas_cambio: number; dias_apartado: number; dias_por_vencer: number
}
export function useConfig() {
  return useQuery({
    queryKey: ['config'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase.from('configuracion').select('clave, valor')
      if (error) throw error
      return Object.fromEntries((data ?? []).map((r) => [r.clave, r.valor])) as Config
    },
  })
}

export type ProductoVenta = {
  id: number; producto: string; detalle: string; disponible: number
  precio_contado: number; precio_credito: number; a_cuenta_sugerida: number | null; lleva_serie: boolean
}
const PRES: Record<string, string> = { armado: 'Armado', para_armar: 'Para armar', no_aplica: '' }

export function useProductosVenta() {
  return useQuery({
    queryKey: ['productos-venta'],
    queryFn: async (): Promise<ProductoVenta[]> => {
      // No usar select('*') en variantes: el costo está oculto (RN-08).
      const [v, s] = await Promise.all([
        supabase.from('variantes')
          .select('id, color, medida, material, presentacion, precio_contado, precio_credito, a_cuenta_sugerida, productos(nombre, lleva_serie)')
          .eq('activo', true),
        supabase.from('v_stock').select('variante_id, disponible'),
      ])
      if (v.error) throw v.error
      const disp = new Map((s.data ?? []).map((r) => [r.variante_id as number, Number(r.disponible)]))
      return (v.data ?? []).map((r: any) => ({
        id: r.id,
        producto: r.productos?.nombre ?? '',
        detalle: [r.color, r.medida, r.material, PRES[r.presentacion]].filter(Boolean).join(' · '),
        disponible: disp.get(r.id) ?? 0,
        precio_contado: Number(r.precio_contado),
        precio_credito: Number(r.precio_credito),
        a_cuenta_sugerida: r.a_cuenta_sugerida == null ? null : Number(r.a_cuenta_sugerida),
        lleva_serie: !!r.productos?.lleva_serie,
      })).sort((a, b) => a.producto.localeCompare(b.producto))
    },
  })
}

export type Cliente = {
  id: number; ci: string; nombre: string; celular: string; direccion: string | null
  nit: string | null; razon_social: string | null; empleador_nombre: string | null
  empleador_telefono: string | null; empleador_direccion: string | null; ocupacion: string | null
  referencia_nombre: string; referencia_telefono: string; referencia_parentesco: string | null
  es_cliente_fijo: boolean; bloqueado: boolean; notas: string | null
}
export const COLUMNAS_CLIENTE =
  'id, ci, nombre, celular, direccion, nit, razon_social, empleador_nombre, empleador_telefono, empleador_direccion, ocupacion, referencia_nombre, referencia_telefono, referencia_parentesco, es_cliente_fijo, bloqueado, notas'

export type Historial = {
  cliente_id: number; creditos_total: number; creditos_activos: number
  productos_en_credito: number; cuotas_atrasadas_hoy: number; veces_con_mas_plazo: number; es_cliente_fijo: boolean
}
export function useHistorial(clienteId?: number) {
  return useQuery({
    queryKey: ['historial', clienteId],
    enabled: !!clienteId,
    queryFn: async () => {
      const { data, error } = await supabase.from('v_historial_cliente').select('*').eq('cliente_id', clienteId!).maybeSingle()
      if (error) throw error
      return data as Historial | null
    },
  })
}

/** Enlace de WhatsApp a un celular boliviano. */
export const enlaceWhatsApp = (celular: string, texto: string) =>
  `https://wa.me/591${celular.replace(/\D/g, '').replace(/^591/, '')}?text=${encodeURIComponent(texto)}`

export const ESTADO_COBRANZA: Record<string, { texto: string; clase: string }> = {
  al_dia: { texto: 'Al día', clase: 'chip-al-dia' },
  por_vencer: { texto: 'Por vencer', clase: 'chip-por-vencer' },
  con_atraso: { texto: 'Atrasado', clase: 'chip-atrasado' },
  vencido: { texto: 'Atrasado', clase: 'chip-atrasado' },
  pagado: { texto: 'Pagado', clase: 'chip-al-dia' },
}

export type Proveedor = { id: number; nombre: string; contacto: string | null; telefono: string | null; nit: string | null; direccion: string | null; notas: string | null; activo: boolean }
export function useProveedores() {
  return useQuery({
    queryKey: ['proveedores'],
    queryFn: async () => {
      const { data, error } = await supabase.from('proveedores').select('id, nombre, contacto, telefono, nit, direccion, notas, activo').order('nombre')
      if (error) throw error
      return data as Proveedor[]
    },
  })
}

export const ESTADO_PEDIDO: Record<string, { texto: string; clase: string }> = {
  borrador: { texto: 'Borrador', clase: 'chip-por-vencer' },
  enviado: { texto: 'Enviado', clase: 'chip-por-vencer' },
  recibido_parcial: { texto: 'Recibido en parte', clase: 'chip-atrasado' },
  recibido: { texto: 'Recibido', clase: 'chip-al-dia' },
  cerrado_con_faltantes: { texto: 'Cerrado con faltantes', clase: 'chip-atrasado' },
  cancelado: { texto: 'Cancelado', clase: 'chip-atrasado' },
}
export const CANALES: Record<string, string> = { whatsapp: 'WhatsApp', llamada: 'Llamada', visita: 'Visita', catalogo: 'Catálogo' }
export const TIPO_RECLAMO: Record<string, string> = { faltante: 'Faltante', sobrante: 'Sobrante', distinto: 'Distinto a lo pedido', danado: 'Dañado' }
export const ESTADO_RECLAMO: Record<string, string> = {
  abierto: 'Abierto', reclamado: 'Reclamado', cambiado: 'Cambiado', descontado: 'Descontado', devuelto: 'Devuelto', aceptado: 'Aceptado',
}
