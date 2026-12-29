/* eslint-disable @typescript-eslint/no-explicit-any */
// Imitación en memoria de la parte de supabase-js que usa la app. No simula las políticas RLS:
// que algo funcione en la demo no demuestra que la base de datos real lo permita.

export type Row = Record<string, any>;
export type Tables = Record<string, Row[]>;

export interface DemoUser {
  id: string;
  email: string;
  password: string;
}

export interface DemoData {
  tables: Tables;
  users: DemoUser[];
}

interface Result {
  data: any;
  error: { message: string; code?: string } | null;
}

const fail = (message: string, code?: string): Result => ({ data: null, error: { message, code } });
const clone = <T>(v: T): T => structuredClone(v);

function compare(a: any, b: any): number {
  if (a == null || b == null) return a == null ? (b == null ? 0 : 1) : -1; // nulos al final
  return a < b ? -1 : a > b ? 1 : 0;
}

class Query implements PromiseLike<Result> {
  private filters: ((r: Row) => boolean)[] = [];
  private sorts: { column: string; asc: boolean }[] = [];
  private window: [number, number] | null = null;
  private columns: string[] | null = null;
  private returning = false;
  private one: 'single' | 'maybe' | null = null;
  private op: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private payload: Row[] = [];
  private conflict: string[] = ['id'];

  constructor(
    private readonly tables: Tables,
    private readonly table: string,
    private readonly nextId: (table: string) => number,
  ) {}

  select(columns = '*'): this {
    this.returning = true;
    this.columns = columns === '*' ? null : columns.split(',').map((c) => c.trim());
    return this;
  }
  insert(rows: Row | Row[]): this {
    return this.write('insert', rows);
  }
  update(row: Row): this {
    return this.write('update', row);
  }
  upsert(rows: Row | Row[], options?: { onConflict?: string }): this {
    if (options?.onConflict) this.conflict = options.onConflict.split(',').map((c) => c.trim());
    return this.write('upsert', rows);
  }
  delete(): this {
    return this.write('delete', []);
  }

  eq(c: string, v: any): this {
    return this.where((r) => r[c] === v);
  }
  neq(c: string, v: any): this {
    return this.where((r) => r[c] !== v);
  }
  gt(c: string, v: any): this {
    return this.where((r) => r[c] != null && r[c] > v);
  }
  gte(c: string, v: any): this {
    return this.where((r) => r[c] != null && r[c] >= v);
  }
  lt(c: string, v: any): this {
    return this.where((r) => r[c] != null && r[c] < v);
  }
  lte(c: string, v: any): this {
    return this.where((r) => r[c] != null && r[c] <= v);
  }
  in(c: string, values: any[]): this {
    return this.where((r) => values.includes(r[c]));
  }
  is(c: string, v: any): this {
    return this.where((r) => (r[c] ?? null) === v);
  }
  ilike(c: string, pattern: string): this {
    const source = pattern
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      .replace(/%/g, '.*')
      .replace(/_/g, '.');
    const re = new RegExp(`^${source}$`, 'i');
    return this.where((r) => re.test(String(r[c] ?? '')));
  }

  order(column: string, options?: { ascending?: boolean }): this {
    this.sorts.push({ column, asc: options?.ascending ?? true });
    return this;
  }
  limit(n: number): this {
    return this.range(0, n - 1);
  }
  range(from: number, to: number): this {
    this.window = [from, to];
    return this;
  }
  single(): this {
    this.one = 'single';
    return this;
  }
  maybeSingle(): this {
    this.one = 'maybe';
    return this;
  }

  then<A = Result, B = never>(
    ok?: ((value: Result) => A | PromiseLike<A>) | null,
    ko?: ((reason: unknown) => B | PromiseLike<B>) | null,
  ): Promise<A | B> {
    return Promise.resolve()
      .then(() => this.run())
      .then(ok, ko);
  }
  catch<B>(ko: (reason: unknown) => B | PromiseLike<B>): Promise<Result | B> {
    return this.then(undefined, ko);
  }

  private where(f: (r: Row) => boolean): this {
    this.filters.push(f);
    return this;
  }
  private write(op: 'insert' | 'update' | 'upsert' | 'delete', rows: Row | Row[]): this {
    this.op = op;
    this.payload = clone(Array.isArray(rows) ? rows : [rows]);
    return this;
  }

  private run(): Result {
    const rows = this.tables[this.table];
    if (!rows) {
      const message = `La tabla «${this.table}» no existe en la demo: añádela en core/backend/demo-data.ts`;
      console.error(message);
      return fail(message, '42P01');
    }
    const matches = (r: Row) => this.filters.every((f) => f(r));
    if (this.op === 'select') return this.shape(rows.filter(matches));

    let touched: Row[] = [];
    if (this.op === 'delete') {
      touched = rows.filter(matches);
      this.tables[this.table] = rows.filter((r) => !touched.includes(r));
    } else if (this.op === 'update') {
      touched = rows.filter(matches);
      touched.forEach((r) => Object.assign(r, this.payload[0]));
    } else {
      for (const row of this.payload) {
        const existing =
          this.op === 'upsert' &&
          rows.find((r) => this.conflict.every((c) => row[c] !== undefined && r[c] === row[c]));
        if (existing) {
          touched.push(Object.assign(existing, row));
          continue;
        }
        if (row['id'] != null && rows.some((r) => r['id'] === row['id'])) {
          return fail('duplicate key value violates unique constraint', '23505');
        }
        const created = {
          id: this.nextId(this.table),
          created_at: new Date().toISOString(),
          ...row,
        };
        rows.push(created);
        touched.push(created);
      }
    }
    return this.returning ? this.shape(touched) : { data: null, error: null };
  }

  private shape(found: Row[]): Result {
    let out = [...found];
    // El primer .order() manda; los siguientes desempatan
    if (this.sorts.length) {
      out.sort((a, b) => {
        for (const s of this.sorts) {
          const d = compare(a[s.column], b[s.column]);
          if (d) return s.asc ? d : -d;
        }
        return 0;
      });
    }
    if (this.window) out = out.slice(this.window[0], this.window[1] + 1);
    const { columns } = this;
    if (columns) out = out.map((r) => Object.fromEntries(columns.map((c) => [c, r[c] ?? null])));
    if (this.one) {
      if (out.length === 1) return { data: clone(out[0]), error: null };
      if (this.one === 'maybe' && !out.length) return { data: null, error: null };
      return fail('JSON object requested, multiple (or no) rows returned', 'PGRST116');
    }
    return { data: clone(out), error: null };
  }
}

const SESSION_KEY = 'canvas_demo_user';

export function createMemoryClient({ tables, users }: DemoData) {
  const files = new Map<string, Blob>();
  const listeners = new Set<(event: string, session: Row | null) => void>();
  let sequence = 100_000;
  const nextId = () => ++sequence;
  const from = (table: string) => new Query(tables, table, nextId);

  // La sesión (no los datos) sobrevive a recargar la pestaña
  let user = users.find((u) => u.id === globalThis.sessionStorage?.getItem(SESSION_KEY)) ?? null;
  const session = () => (user ? { user: { id: user.id, email: user.email } } : null);
  const setUser = (next: DemoUser | null, event: string) => {
    user = next;
    if (next) globalThis.sessionStorage?.setItem(SESSION_KEY, next.id);
    else globalThis.sessionStorage?.removeItem(SESSION_KEY);
    listeners.forEach((l) => l(event, session()));
  };

  const auth = {
    async getSession() {
      return { data: { session: session() }, error: null };
    },
    onAuthStateChange(listener: (event: string, session: any) => void) {
      listeners.add(listener);
      return { data: { subscription: { unsubscribe: () => void listeners.delete(listener) } } };
    },
    async signInWithPassword({ email, password }: { email: string; password: string }) {
      const found = users.find((u) => u.email === email.toLowerCase() && u.password === password);
      if (!found) return { data: null, error: { message: 'Invalid login credentials' } };
      setUser(found, 'SIGNED_IN');
      return { data: { user: session()?.user }, error: null };
    },
    async signUp({ email, password }: { email: string; password: string }) {
      if (users.some((u) => u.email === email.toLowerCase())) {
        return { data: { user: null }, error: { message: 'User already registered' } };
      }
      const created = { id: `demo-${nextId()}`, email: email.toLowerCase(), password };
      users.push(created);
      return { data: { user: { id: created.id, email: created.email } }, error: null };
    },
    async resetPasswordForEmail(_email: string, _options?: { redirectTo?: string }) {
      return { data: {}, error: null };
    },
    async updateUser({ password }: { password: string }) {
      if (!user) return { data: null, error: { message: 'Auth session missing!' } };
      user.password = password;
      return { data: { user: session()?.user }, error: null };
    },
    async signOut() {
      setUser(null, 'SIGNED_OUT');
      return { error: null };
    },
  };

  const storage = {
    from: (bucket: string) => ({
      async upload(path: string, file: Blob, _options?: Row) {
        files.set(`${bucket}/${path}`, file);
        return { data: { path }, error: null };
      },
      async createSignedUrl(path: string, _seconds: number) {
        const file = files.get(`${bucket}/${path}`);
        return file
          ? { data: { signedUrl: URL.createObjectURL(file) }, error: null }
          : { data: null, error: { message: 'Object not found' } };
      },
      getPublicUrl(path: string) {
        const file = files.get(`${bucket}/${path}`);
        return { data: { publicUrl: file ? URL.createObjectURL(file) : '/icons/logo.jpg' } };
      },
    }),
  };

  const functions: Record<string, (p: Row) => any> = {
    session_occupancy({ p_from, p_to }) {
      const map = new Map<string, Row>();
      const count = (rows: Row[], key: 'cancels' | 'bookings') =>
        rows
          .filter((r) => r['session_date'] >= p_from && r['session_date'] <= p_to)
          .forEach((r) => {
            const k = `${r['group_id']}|${r['session_date']}`;
            const entry = map.get(k) ?? {
              group_id: r['group_id'],
              session_date: r['session_date'],
              cancels: 0,
              bookings: 0,
            };
            entry[key]++;
            map.set(k, entry);
          });
      count(tables['session_cancellations'], 'cancels');
      count(tables['family_session_cancellations'], 'cancels');
      count(
        tables['session_bookings'].filter((b) => !b['cancelled_at']),
        'bookings',
      );
      return [...map.values()];
    },
    teacher_payment_status: ({ p_year, p_month }) =>
      tables['payments']
        .filter((p) => p['year'] === p_year && p['month'] === p_month)
        .map((p) => ({ student_id: p['student_id'], status: p['status'] })),
    get_gift_voucher({ p_code }) {
      const code = String(p_code).trim().toUpperCase();
      return tables['gift_vouchers']
        .filter((v) => v['paid'] && v['code'] === code)
        .map((v) => ({ ...v, expired: v['expires_at'] < new Date().toISOString() }));
    },
    create_gift_voucher(p) {
      const code = `CANVAS-${nextId()}`;
      tables['gift_vouchers'].push({
        id: nextId(),
        created_at: new Date().toISOString(),
        code,
        type: p['p_type'],
        amount: p['p_amount'],
        buyer_name: p['p_buyer_name'],
        buyer_email: p['p_buyer_email'],
        buyer_phone: p['p_buyer_phone'],
        recipient_name: p['p_recipient_name'],
        message: p['p_message'],
        receipt_path: p['p_receipt_path'],
        source: 'app',
        paid: false,
        redeemed: false,
        expires_at: null,
        sent_at: null,
      });
      return code;
    },
    redeem_gift_voucher({ p_code, p_name }) {
      const v = tables['gift_vouchers'].find((x) => x['code'] === p_code && !x['redeemed']);
      if (v) Object.assign(v, { redeemed: true, redeemed_by: p_name });
      return !!v;
    },
  };

  return {
    from,
    auth,
    storage,
    async rpc(name: string, params: Row = {}): Promise<Result> {
      const fn = functions[name];
      if (!fn)
        return fail(`La función «${name}» no existe en la demo (core/backend/memory-client.ts)`);
      return { data: clone(fn(params)), error: null };
    },
  };
}
