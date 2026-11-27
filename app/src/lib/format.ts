const bs = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 14500 → "Bs 14.500,00" */
export const formatoBs = (n: number | string | null | undefined) =>
  // "Bs" y el monto van unidos por un espacio que no se corta de línea en el celular
  'Bs\u00A0' + bs.format(Number(n ?? 0)).replace(/[\u00A0\u202F]/g, '.')

/** Fecha en dd/mm/aaaa, zona America/La_Paz */
export const formatoFecha = (d: string | Date) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(typeof d === 'string' ? new Date(d) : d)

/** Texto para buscar sin importar tildes ni mayúsculas: "Cómoda" → "comoda" */
export const normalizar = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
