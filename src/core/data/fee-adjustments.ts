import { setFeeAdjustments } from '../../domain/fees';
import { sb } from '../supabase';

export async function loadFeeAdjustments() {
  try {
    const { data, error } = await sb.from('fee_adjustments').select('*');
    if (!error && data)
      setFeeAdjustments(data.map((r) => ({ ...r, year: Number(r.year), month: Number(r.month) })));
  } catch (e) {}
}
