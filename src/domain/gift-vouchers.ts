// ===================== BONOS REGALO (compra pública, solo digital) =====================
export const GIFT_TYPES = [
  { id: 'taller', label: 'Un taller', price: 30, desc: 'El regalo clásico: acrílico, acuarela…' },
  { id: 'taller_dos', label: 'Taller para dos', price: 55, desc: 'Para parejas y amigas' },
  {
    id: 'dia_peques',
    label: 'Un día de talleres de peques',
    price: 35,
    desc: 'Canjeable en el campamento de Navidad o en el siguiente',
  },
  { id: 'cinco_clases', label: 'Bono de 5 clases', price: 120, desc: 'Para probar un mes entero' },
  { id: 'libre', label: 'Importe libre', price: null, desc: 'Desde 20 €, tú eliges' },
];

export function giftTypeLabel(id: string) {
  const t = GIFT_TYPES.find((x) => x.id === id);
  return t ? t.label : 'Bono regalo';
}
