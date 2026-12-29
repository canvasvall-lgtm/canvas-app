// Redondea a 2 decimales y evita el ruido de coma flotante de JS (ej. 2572.7400000000002 -> 2572.74)
export function roundMoney(n: number) {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}
