// Storage rechaza claves con acentos, espacios, ñ, emojis… ("Invalid key"): dejamos solo caracteres seguros
export function safeFileName(name: string | null | undefined) {
  const raw = String(name || 'archivo');
  const dot = raw.lastIndexOf('.');
  const base = dot > 0 ? raw.slice(0, dot) : raw;
  const ext = dot > 0 ? raw.slice(dot + 1) : '';
  const clean = (t: string) =>
    t
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '');
  const b = clean(base).slice(0, 60) || 'archivo';
  const e = clean(ext).slice(0, 8).toLowerCase();
  return e ? b + '.' + e : b;
}
