/**
 * In-memory stand-in for the Supabase client the app uses (lib/supabase.ts).
 * Supports the PostgREST builder calls the data layer makes (select/insert/update/delete,
 * eq/in/order/limit/single/maybeSingle), the get_tournament_decks and matchup aggregates RPCs, and the auth calls.
 * It enforces the same server rules the real database does where the app depends on them:
 *  - tournaments.deck is not client-selectable (locked column; reads go through the RPC)
 *  - "tournament rounds" is unique on (tournament, round_num) -> error code 23505
 * Every write is recorded in fake.writes so tests can assert the exact stored shape.
 */
import { aggregateMatchupRows, matchupRowsFromHistory } from '@training-court/core';

type Row = Record<string, any>;
type Filter = [string, unknown];
type Write = { table: string; op: 'insert' | 'update' | 'delete'; values?: Row; filters: Filter[] };

const LOCKED: Record<string, string[]> = { tournaments: ['deck', 'statler_code'] };

let seq = 0;
const uid = () => 'id-' + (++seq).toString().padStart(4, '0');

export class FakeSupabase {
  tables: Record<string, Row[]> = {};
  writes: Write[] = [];
  users: { id: string; email: string; password: string }[] = [];
  session: any = null;
  listeners = new Set<(event: string, session: any) => void>();
  /** Force the next matching operation to fail: e.g. failNext = { table: 'logs', op: 'insert', message: 'boom' }. */
  failNext: { table: string; op: string; message: string; code?: string } | null = null;

  reset() {
    this.tables = { logs: [], tournaments: [], 'tournament rounds': [], 'user data': [] };
    this.writes = [];
    this.users = [];
    this.session = null;
    this.failNext = null;
    this.listeners.clear();
  }

  rows(table: string) {
    return (this.tables[table] ??= []);
  }

  seed(table: string, rows: Row[]) {
    this.rows(table).push(...rows.map((r) => ({ id: r.id ?? uid(), created_at: r.created_at ?? new Date().toISOString(), ...r })));
  }

  signInAs(user: { id: string; email: string }) {
    this.session = { access_token: 'token-' + user.id, user: { id: user.id, email: user.email } };
  }

  from(table: string) {
    return new Query(this, table);
  }

  async rpc(fn: string, args: { ids: string[] } = { ids: [] }) {
    if (fn === 'get_authenticated_user_matchup_aggregates_v1') {
      // Same rows as the SQL function: the signed-in user's logs + every game of their tournament rounds.
      const owner = this.session?.user.id;
      if (!owner) return { data: [], error: null };
      const tournaments = this.rows('tournaments').filter((t) => t.user === owner);
      const ids = new Set(tournaments.map((t) => t.id));
      const rows = matchupRowsFromHistory(
        this.rows('logs').filter((l) => l.user === owner) as any,
        tournaments as any,
        this.rows('tournament rounds').filter((r) => ids.has(r.tournament)) as any,
      );
      return { data: aggregateMatchupRows(rows), error: null };
    }
    if (fn !== 'get_tournament_decks') return { data: null, error: { message: 'unknown rpc ' + fn, code: 'PGRST202' } };
    const owner = this.session?.user.id;
    const data = this.rows('tournaments')
      .filter((t) => args.ids.includes(t.id))
      .map((t) => ({ id: t.id, deck: t.user === owner ? (t.deck ?? null) : null, statler_code: t.statler_code ?? null }));
    return { data, error: null };
  }

  auth = {
    getSession: async () => ({ data: { session: this.session }, error: null }),
    onAuthStateChange: (cb: (event: string, session: any) => void) => {
      this.listeners.add(cb);
      return { data: { subscription: { unsubscribe: () => this.listeners.delete(cb) } } };
    },
    signInWithPassword: async ({ email, password }: { email: string; password: string }) => {
      const u = this.users.find((x) => x.email === email && x.password === password);
      if (!u) return { data: { session: null }, error: { message: 'Invalid login credentials' } };
      this.signInAs(u);
      this.listeners.forEach((l) => l('SIGNED_IN', this.session));
      return { data: { session: this.session }, error: null };
    },
    signOut: async () => {
      this.session = null;
      this.listeners.forEach((l) => l('SIGNED_OUT', null));
      return { error: null };
    },
    startAutoRefresh: () => undefined,
    stopAutoRefresh: () => undefined,
  };
}

class Query implements PromiseLike<any> {
  private op: 'select' | 'insert' | 'update' | 'delete' = 'select';
  private columns: string | null = null;
  private returning = false;
  private values: Row[] = [];
  private patch: Row = {};
  private filters: Filter[] = [];
  /** Range filters (lt / lte / gte) on selects; kept out of 'filters' so recorded writes stay the same. */
  private ranges: [string, 'lt' | 'lte' | 'gte', string][] = [];
  private orderBy: { col: string; asc: boolean } | null = null;
  private max: number | null = null;
  private window: [number, number] | null = null;
  private mode: 'many' | 'single' | 'maybe' = 'many';

  constructor(private db: FakeSupabase, private table: string) {}

  select(columns = '*') {
    if (this.op === 'select') this.columns = columns;
    else this.returning = true;
    this.columns = columns;
    return this;
  }
  insert(values: Row | Row[]) {
    this.op = 'insert';
    this.values = Array.isArray(values) ? values : [values];
    return this;
  }
  /** Replaces the row with the same id, or adds it. Recorded as an insert. */
  upsert(values: Row) {
    this.db.tables[this.table] = this.db.rows(this.table).filter((r) => r.id !== values.id);
    return this.insert(values);
  }
  update(patch: Row) {
    this.op = 'update';
    this.patch = patch;
    return this;
  }
  delete() {
    this.op = 'delete';
    return this;
  }
  eq(col: string, value: unknown) {
    this.filters.push([col, value]);
    return this;
  }
  /** Recorded as ['<col>.in', values], like PostgREST's col=in.(...). */
  in(col: string, values: unknown[]) {
    this.filters.push([col + '.in', values]);
    return this;
  }
  lt(col: string, value: string) {
    this.ranges.push([col, 'lt', value]);
    return this;
  }
  lte(col: string, value: string) {
    this.ranges.push([col, 'lte', value]);
    return this;
  }
  gte(col: string, value: string) {
    this.ranges.push([col, 'gte', value]);
    return this;
  }
  order(col: string, opts?: { ascending?: boolean }) {
    this.orderBy = { col, asc: opts?.ascending !== false };
    return this;
  }
  range(from: number, to: number) {
    this.window = [from, to];
    return this;
  }
  limit(n: number) {
    this.max = n;
    return this;
  }
  single() {
    this.mode = 'single';
    return this;
  }
  maybeSingle() {
    this.mode = 'maybe';
    return this;
  }
  returns() {
    return this;
  }

  private match(r: Row) {
    // Compare times as instants (ISO strings with different offsets/precision sort wrong as text).
    const at = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : (v as number));
    return (
      this.filters.every(([c, v]) => (c.endsWith('.in') ? (v as unknown[]).includes(r[c.slice(0, -3)]) : r[c] === v)) &&
      this.ranges.every(([c, op, v]) => (op === 'lt' ? at(r[c]) < at(v) : op === 'lte' ? at(r[c]) <= at(v) : at(r[c]) >= at(v)))
    );
  }

  private project(r: Row) {
    if (!this.columns || this.columns.trim() === '*') {
      const out = { ...r };
      for (const c of LOCKED[this.table] ?? []) delete out[c];
      return out;
    }
    const out: Row = {};
    for (const c of this.columns.split(',').map((s) => s.trim())) out[c] = r[c] ?? null;
    return out;
  }

  private run(): { data: any; error: any } {
    const db = this.db;
    const fail = db.failNext;
    if (fail && fail.table === this.table && fail.op === this.op) {
      db.failNext = null;
      return { data: null, error: { message: fail.message, code: fail.code } };
    }
    const rows = db.rows(this.table);
    if (this.columns && this.columns !== '*') {
      const locked = (LOCKED[this.table] ?? []).filter((c) => this.columns!.split(',').map((s) => s.trim()).includes(c));
      if (locked.length) return { data: null, error: { message: 'permission denied for column ' + locked[0], code: '42501' } };
    }
    let result: Row[] = [];
    if (this.op === 'insert') {
      for (const v of this.values) {
        if (this.table === 'tournament rounds' && rows.some((r) => r.tournament === v.tournament && r.round_num === v.round_num)) {
          return { data: null, error: { message: 'duplicate key value violates unique constraint', code: '23505' } };
        }
      }
      result = this.values.map((v) => ({ id: v.id ?? uid(), created_at: new Date().toISOString(), ...v }));
      rows.push(...result);
      for (const v of this.values) db.writes.push({ table: this.table, op: 'insert', values: v, filters: [] });
    } else if (this.op === 'update') {
      result = rows.filter((r) => this.match(r));
      result.forEach((r) => Object.assign(r, this.patch));
      db.writes.push({ table: this.table, op: 'update', values: this.patch, filters: this.filters });
    } else if (this.op === 'delete') {
      result = rows.filter((r) => this.match(r));
      db.tables[this.table] = rows.filter((r) => !this.match(r));
      db.writes.push({ table: this.table, op: 'delete', filters: this.filters });
    } else {
      result = rows.filter((r) => this.match(r));
      if (this.orderBy) {
        const { col, asc } = this.orderBy;
        result = [...result].sort((a, b) => (a[col] < b[col] ? -1 : a[col] > b[col] ? 1 : 0) * (asc ? 1 : -1));
      }
      if (this.window) result = result.slice(this.window[0], this.window[1] + 1);
      if (this.max != null) result = result.slice(0, this.max);
    }
    if (this.op !== 'select' && !this.returning) return { data: null, error: null };
    const data = result.map((r) => this.project(r));
    if (this.mode === 'single') return data.length === 1 ? { data: data[0], error: null } : { data: null, error: { message: 'JSON object requested, multiple (or no) rows returned', code: 'PGRST116' } };
    if (this.mode === 'maybe') return { data: data[0] ?? null, error: null };
    return { data, error: null };
  }

  then<A = any, B = never>(onfulfilled?: ((value: any) => A | PromiseLike<A>) | null, onrejected?: ((reason: any) => B | PromiseLike<B>) | null): PromiseLike<A | B> {
    return Promise.resolve().then(() => this.run()).then(onfulfilled, onrejected);
  }
}

export const fake = new FakeSupabase();
fake.reset();
