import { beforeEach, describe, expect, it } from 'vitest';
import { createDemoData, DEMO_PASSWORD } from './demo-data';
import { createMemoryClient } from './memory-client';

let sb: ReturnType<typeof createMemoryClient>;
beforeEach(() => {
  sessionStorage.clear();
  sb = createMemoryClient(createDemoData());
});

describe('cliente en memoria', () => {
  it('filtra, ordena y recorta como Supabase', async () => {
    const { data } = await sb
      .from('groups')
      .select('id,name')
      .gte('fee', 60)
      .order('id', { ascending: false })
      .limit(2);
    expect(data).toEqual([
      { id: 5, name: 'Aerografía' },
      { id: 4, name: 'Acuarela' },
    ]);
  });
  it('upsert actualiza por la clave de conflicto y crea lo que no existe', async () => {
    const key = { onConflict: 'student_id,year,month' };
    const row = { student_id: 'alumno-7', year: 2026, month: 10 };
    await sb.from('payments').upsert([{ ...row, status: 'uploaded' }], key);
    await sb.from('payments').upsert([{ ...row, status: 'validated' }], key);
    const { data } = await sb
      .from('payments')
      .select()
      .eq('student_id', 'alumno-7')
      .eq('month', 10);
    expect(data).toHaveLength(1);
    expect(data[0].status).toBe('validated');
  });
  it('un borrado sin coincidencias devuelve una lista vacía, no un error', async () => {
    expect(await sb.from('groups').delete().eq('id', 999).select()).toEqual({
      data: [],
      error: null,
    });
  });
  it('devuelve copias: cambiarlas no altera los datos', async () => {
    const first = await sb.from('groups').select().eq('id', 1).single();
    first.data.name = 'otro';
    const again = await sb.from('groups').select().eq('id', 1).single();
    expect(again.data.name).not.toBe('otro');
  });
  it('avisa si falta la tabla en la demo', async () => {
    expect((await sb.from('inventada').select()).error?.message).toContain('demo-data.ts');
  });
  it('la sesión exige la contraseña correcta', async () => {
    const email = 'direccion@demo.canvas';
    expect((await sb.auth.signInWithPassword({ email, password: 'x' })).error).not.toBeNull();
    expect((await sb.auth.signInWithPassword({ email, password: DEMO_PASSWORD })).error).toBeNull();
    expect((await sb.auth.getSession()).data.session?.user.email).toBe(email);
  });
});
