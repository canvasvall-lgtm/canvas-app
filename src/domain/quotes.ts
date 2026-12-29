import { weekOfYear } from './dates';

export const ART_QUOTES = [
  {
    quote:
      'Cada niño es un artista. El problema es cómo seguir siendo artista una vez que crecemos.',
    author: 'Pablo Picasso',
  },
  {
    quote: 'El arte lava de nuestras almas el polvo de la vida cotidiana.',
    author: 'Pablo Picasso',
  },
  { quote: 'Sueño mi pintura y luego pinto mi sueño.', author: 'Vincent van Gogh' },
  {
    quote: 'Lo que se hace por amor siempre tiene lugar más allá del bien y del mal.',
    author: 'Vincent van Gogh',
  },
  {
    quote: 'Dibujar es la honestidad del arte. No hay posibilidad de hacer trampa.',
    author: 'Salvador Dalí',
  },
  {
    quote: 'No hay reglas fijas para pintar. Cada persona debe encontrar su propio camino.',
    author: "Georgia O'Keeffe",
  },
  {
    quote: 'El propósito del arte es lavar el polvo de la vida diaria de nuestras almas.',
    author: 'Pablo Picasso',
  },
  { quote: 'La simplicidad es la máxima sofisticación.', author: 'Leonardo da Vinci' },
  {
    quote: 'El arte no reproduce lo visible, sino que hace visible lo que no siempre lo es.',
    author: 'Paul Klee',
  },
  { quote: 'Todo lo que puedas imaginar es real.', author: 'Pablo Picasso' },
  { quote: 'Un cuadro que no tiene sentimiento no es nada.', author: 'Frida Kahlo' },
  { quote: 'Pinto flores para que no mueran.', author: 'Frida Kahlo' },
  {
    quote: 'El color es un poder que influye directamente sobre el alma.',
    author: 'Wassily Kandinsky',
  },
  { quote: 'El aprendizaje nunca agota la mente.', author: 'Leonardo da Vinci' },
  { quote: 'La creatividad es la inteligencia divirtiéndose.', author: 'Albert Einstein' },
  { quote: 'El buen gusto es enemigo de la creatividad.', author: 'Pablo Picasso' },
  {
    quote:
      'Hay pintores que transforman el sol en un punto amarillo, pero hay otros que, con la ayuda de su arte y su inteligencia, transforman un punto amarillo en sol.',
    author: 'Pablo Picasso',
  },
  { quote: 'El arte es la mentira que nos permite comprender la verdad.', author: 'Pablo Picasso' },
  { quote: 'Cada obra de arte es hija de su época.', author: 'Wassily Kandinsky' },
  {
    quote: 'Prefiero pintar los ojos de la gente antes que las catedrales.',
    author: 'Auguste Renoir',
  },
];

export function quoteOfTheWeek() {
  const w = weekOfYear(new Date());
  return ART_QUOTES[w % ART_QUOTES.length];
}
