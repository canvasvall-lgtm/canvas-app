import { sb } from '../supabase';

// Abre un justificante guardado en Storage. Prueba cada carpeta de la lista (por si alguno se
// subió a una carpeta con otro nombre) y, si no se puede abrir, lo dice en vez de no hacer nada.
export async function openReceipt(buckets, path) {
  if (!path) {
    alert('Este pago no tiene justificante guardado.');
    return;
  }
  let lastErr = null;
  for (const bucket of buckets) {
    const { data, error } = await sb.storage.from(bucket).createSignedUrl(path, 3600);
    if (data && data.signedUrl) {
      window.open(data.signedUrl, '_blank');
      return;
    }
    lastErr = error;
  }
  alert('No se ha podido abrir el justificante' + (lastErr ? ': ' + lastErr.message : '.'));
}
