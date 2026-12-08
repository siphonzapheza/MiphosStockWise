const zarFormatter = new Intl.NumberFormat('en-ZA', {
  style: 'currency',
  currency: 'ZAR',
})

// Formats a number as South African rand, e.g. R 1 234,56
export function zar(value) {
  return zarFormatter.format(Number(value || 0))
}
