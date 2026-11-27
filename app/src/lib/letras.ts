const U = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco',
  'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve']
const D = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa']
const C = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos']

function hasta999(n: number): string {
  if (n === 0) return ''
  if (n === 100) return 'cien'
  const c = Math.floor(n / 100), r = n % 100
  const resto = r < 30 ? U[r] : D[Math.floor(r / 10)] + (r % 10 ? ' y ' + U[r % 10] : '')
  return [C[c], resto].filter(Boolean).join(' ')
}

const apocope = (s: string) => s.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un')

function entero(n: number): string {
  if (n === 0) return 'cero'
  const millones = Math.floor(n / 1_000_000), miles = Math.floor((n % 1_000_000) / 1000), resto = n % 1000
  const partes: string[] = []
  if (millones) partes.push(millones === 1 ? 'un millón' : `${apocope(hasta999(millones))} millones`)
  if (miles) partes.push(miles === 1 ? 'mil' : `${apocope(hasta999(miles))} mil`)
  if (resto) partes.push(hasta999(resto))
  return partes.join(' ')
}

/** 14500 → "Catorce mil quinientos 00/100 Bolivianos" */
export function montoEnLetras(monto: number | string): string {
  const n = Math.round(Number(monto) * 100) / 100
  const e = Math.floor(n), cent = Math.round((n - e) * 100)
  const t = entero(e)
  return `${t.charAt(0).toUpperCase()}${t.slice(1)} ${String(cent).padStart(2, '0')}/100 Bolivianos`
}

/** "2026-07-06" o ISO → "06 de julio de 2026" */
export const fechaLarga = (d: string) =>
  new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', day: '2-digit', month: 'long', year: 'numeric' })
    .format(new Date(d.length === 10 ? d + 'T12:00:00' : d))
