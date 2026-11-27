const bs = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** 14500 → "Bs 14.500,00" */
export const formatoBs = (n: number | string | null | undefined) =>
  'Bs ' + bs.format(Number(n ?? 0)).replace(/ /g, '.')

/** Fecha en dd/mm/aaaa, zona America/La_Paz */
export const formatoFecha = (d: string | Date) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', day: '2-digit', month: '2-digit', year: 'numeric' })
    .format(typeof d === 'string' ? new Date(d) : d)
