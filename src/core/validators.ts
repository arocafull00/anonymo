/** Validación de dígitos y letras de control de identificadores. */

const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE'

export function dniValid(raw: string): boolean {
  const s = raw.replace(/[\s.-]/g, '').toUpperCase()
  const m = /^(\d{8})([A-Z])$/.exec(s)
  return !!m && DNI_LETTERS[Number(m[1]) % 23] === m[2]
}

export function nieValid(raw: string): boolean {
  const s = raw.replace(/[\s.-]/g, '').toUpperCase()
  const m = /^([XYZ])(\d{7})([A-Z])$/.exec(s)
  if (!m) return false
  const n = Number('XYZ'.indexOf(m[1]) + m[2])
  return DNI_LETTERS[n % 23] === m[3]
}

export function cifValid(raw: string): boolean {
  const s = raw.replace(/[\s.-]/g, '').toUpperCase()
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(s)
  if (!m) return false
  const d = m[2].split('').map(Number)
  let sum = d[1] + d[3] + d[5]
  for (const i of [0, 2, 4, 6]) {
    const x = d[i] * 2
    sum += x > 9 ? x - 9 : x
  }
  const c = (10 - (sum % 10)) % 10
  const letter = 'JABCDEFGHI'[c]
  if ('PQRSNW'.includes(m[1])) return m[3] === letter
  if ('ABEH'.includes(m[1])) return m[3] === String(c)
  return m[3] === String(c) || m[3] === letter
}

/** Longitud del IBAN por país (los más habituales). */
export const IBAN_LENGTHS: Record<string, number> = {
  ES: 24, AD: 24, PT: 25, FR: 27, IT: 27, DE: 22, GB: 22, IE: 22, NL: 18, BE: 16, LU: 20, CH: 21, AT: 20,
  PL: 28, SE: 24, DK: 18, FI: 18, NO: 15, GR: 27, MT: 31, MC: 27, CZ: 24, SK: 24, HU: 28, RO: 24, BG: 22,
  HR: 21, SI: 19, LT: 20, LV: 21, EE: 20, CY: 28, IS: 26, LI: 21, SM: 27, GI: 23, MA: 28, TR: 26, BR: 29,
}

export function ibanValid(raw: string): boolean {
  const s = raw.replace(/\s/g, '').toUpperCase()
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{8,30}$/.test(s)) return false
  const len = IBAN_LENGTHS[s.slice(0, 2)]
  if (len && s.length !== len) return false
  const r = s.slice(4) + s.slice(0, 4)
  let rem = 0
  for (const ch of r) {
    const v = ch >= 'A' && ch <= 'Z' ? String(ch.charCodeAt(0) - 55) : ch
    for (const digit of v) rem = (rem * 10 + Number(digit)) % 97
  }
  return rem === 1
}

export function luhnValid(raw: string): boolean {
  const s = raw.replace(/\D/g, '')
  if (s.length < 13 || s.length > 19) return false
  let sum = 0
  let dbl = false
  for (let i = s.length - 1; i >= 0; i--) {
    let n = Number(s[i])
    if (dbl) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
    dbl = !dbl
  }
  return sum % 10 === 0
}

/** Número de la Seguridad Social: 12 dígitos, los dos últimos son el resto de dividir los diez primeros entre 97. */
export function nssValid(raw: string): boolean {
  const s = raw.replace(/\D/g, '')
  if (s.length !== 12) return false
  return Number(s.slice(0, 10)) % 97 === Number(s.slice(10))
}

export function dateValid(d: number, m: number, y: number): boolean {
  if (m < 1 || m > 12 || d < 1 || d > 31) return false
  if (y < 100) return true
  return y >= 1900 && y <= 2100
}
