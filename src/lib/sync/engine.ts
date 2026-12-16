/**
 * Local-first sync.
 *
 * The app's store stays the source of truth on each device and works offline. The
 * engine watches it for changes, pushes changed records to the remote (Firestore:
 * users/{uid}/{collection}/{id}) and applies records written by other devices.
 *
 * Rules:
 *  - Every remote doc carries `u` (time of the write) and `dev` (platform that wrote it).
 *  - A remote record newer than what this device knows is applied, unless the same record
 *    also has local changes waiting to go up. Then:
 *      entries      → a conflict the learner resolves ("¿cuál se queda?"), nothing is lost
 *      cards        → the card with the more recent review wins
 *      everything else → the remote (latest write) wins
 *  - reviewLog is append-only, so it never conflicts.
 *  - Deletions travel as tombstones ({ del: true }).
 */

export type Col = 'notebooks' | 'lessons' | 'entries' | 'cards' | 'classes' | 'reviewLog' | 'settings';
export const COLS: Col[] = ['notebooks', 'lessons', 'entries', 'cards', 'classes', 'reviewLog', 'settings'];

export type RemoteDoc = { id: string; u: number; dev?: string; d?: string; del?: boolean };
export interface Remote {
  /** Calls back with docs written after `since` (and later changes). Returns unsubscribe. */
  subscribe(col: Col, since: number, onDocs: (docs: RemoteDoc[]) => void, onError: (e: unknown) => void): () => void;
  write(ops: { col: Col; doc: RemoteDoc }[]): Promise<void>;
}

export type Meta = {
  uid?: string;
  known: Record<string, number>; // `${col}/${id}` → u of the version this device has
  pending: Record<string, 'put' | 'del'>;
  since: Partial<Record<Col, number>>;
};
export interface MetaStorage {
  load(): Promise<Meta | null>;
  save(m: Meta): Promise<void>;
}

export type Conflict = { col: 'entries'; id: string; local: unknown; remote: unknown; remoteU: number; remoteDev?: string; localU: number };
export type SyncStatus = { state: 'off' | 'syncing' | 'synced' | 'error'; pending: number; conflicts: Conflict[]; lastSync?: number; error?: string };

type AnyState = Record<string, unknown>;
export interface StoreApi {
  getState(): AnyState;
  setState(partial: AnyState): void;
  subscribe(listener: (state: AnyState, prev: AnyState) => void): () => void;
}

const SETTINGS_LOCAL_ONLY = ['geminiKey', 'readerText'];
const key = (col: Col, id: string) => `${col}/${id}`;
const logId = (r: { at: string; entryId: string }) => `${r.at}|${r.entryId}`;

/** Records of a collection keyed by id. */
function recordsOf(state: AnyState, col: Col): Record<string, unknown> {
  switch (col) {
    case 'cards':
      return (state.cards as Record<string, unknown>) ?? {};
    case 'settings': {
      const s = { ...((state.settings as Record<string, unknown>) ?? {}) };
      SETTINGS_LOCAL_ONLY.forEach((k) => delete s[k]);
      return { main: s };
    }
    case 'reviewLog':
      return Object.fromEntries(((state.reviewLog as { at: string; entryId: string }[]) ?? []).map((r) => [logId(r), r]));
    default:
      return Object.fromEntries(((state[col] as { id: string }[]) ?? []).map((r) => [r.id, r]));
  }
}

/** Serialise, rounding ink coordinates so class pages stay small. */
const ser = (v: unknown) => JSON.stringify(v, (k, x) => ((k === 'x' || k === 'y' || k === 't') && typeof x === 'number' ? Math.round(x) : x));

export class SyncEngine {
  private meta: Meta = { known: {}, pending: {}, since: {} };
  private unsubs: (() => void)[] = [];
  private applying = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private pushing = false;
  private conflicts = new Map<string, Conflict>();
  private status: SyncStatus = { state: 'off', pending: 0, conflicts: [] };
  private listeners = new Set<(s: SyncStatus) => void>();
  /** Last known records, to diff by reference (setting/JSON for settings). */
  private snapshot: Partial<Record<Col, Record<string, unknown>>> = {};

  constructor(
    private store: StoreApi,
    private remote: Remote,
    private storage: MetaStorage,
    private opts: { device: string; now?: () => number; debounceMs?: number } = { device: 'web' },
  ) {}

  private now() {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  onStatus(l: (s: SyncStatus) => void) {
    this.listeners.add(l);
    l(this.status);
    return () => {
      this.listeners.delete(l);
    };
  }

  private emit(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch, pending: Object.keys(this.meta.pending).length, conflicts: Array.from(this.conflicts.values()) };
    this.listeners.forEach((l) => l(this.status));
  }

  async start(uid: string) {
    this.stop();
    const saved = await this.storage.load();
    if (saved && saved.uid === uid) this.meta = saved;
    else {
      // First sync of this account on this device: everything local goes up.
      this.meta = { uid, known: {}, pending: {}, since: {} };
      const state = this.store.getState();
      for (const col of COLS) for (const id of Object.keys(recordsOf(state, col))) this.meta.pending[key(col, id)] = 'put';
    }
    this.takeSnapshot();
    this.unsubs.push(this.store.subscribe((s) => this.onLocalChange(s)));
    for (const col of COLS) {
      this.unsubs.push(
        this.remote.subscribe(
          col,
          this.meta.since[col] ?? 0,
          (docs) => this.onRemote(col, docs),
          (e) => {
            console.warn('Sincronización:', e);
            console.warn('Sincronización:', e);
      this.emit({ state: 'error', error: String((e as Error)?.message ?? e) });
          },
        ),
      );
    }
    this.emit({ state: 'syncing' });
    this.schedulePush(0);
  }

  stop() {
    this.unsubs.forEach((u) => u());
    this.unsubs = [];
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.emit({ state: 'off' });
  }

  /** Forget the account on this device (sign-out). Local data stays. */
  async reset() {
    this.stop();
    this.meta = { known: {}, pending: {}, since: {} };
    this.conflicts.clear();
    await this.storage.save(this.meta);
    this.emit({ state: 'off' });
  }

  private takeSnapshot() {
    const s = this.store.getState();
    for (const col of COLS) this.snapshot[col] = recordsOf(s, col);
  }

  private onLocalChange(state: AnyState) {
    if (this.applying) return;
    let changed = false;
    for (const col of COLS) {
      const next = recordsOf(state, col);
      const prev = this.snapshot[col] ?? {};
      if (col === 'settings') {
        if (ser(next.main) !== ser(prev.main)) {
          this.meta.pending[key(col, 'main')] = 'put';
          changed = true;
        }
      } else {
        for (const id of Object.keys(next)) {
          if (next[id] !== prev[id]) {
            this.meta.pending[key(col, id)] = 'put';
            changed = true;
          }
        }
        for (const id of Object.keys(prev)) {
          if (!(id in next)) {
            this.meta.pending[key(col, id)] = 'del';
            changed = true;
          }
        }
      }
      this.snapshot[col] = next;
    }
    if (changed) {
      this.emit({ state: 'syncing' });
      this.schedulePush();
    }
  }

  private onRemote(col: Col, docs: RemoteDoc[]) {
    const state = this.store.getState();
    const local = recordsOf(state, col);
    const puts: Record<string, unknown> = {};
    const dels: string[] = [];
    for (const doc of docs) {
      const k = key(col, doc.id);
      this.meta.since[col] = Math.max(this.meta.since[col] ?? 0, doc.u);
      if ((this.meta.known[k] ?? -1) >= doc.u) continue; // already have it (or it's our own write)
      const remoteVal = doc.del ? undefined : JSON.parse(doc.d ?? 'null');
      const pending = this.meta.pending[k];
      if (pending) {
        const same = ser(remoteVal) === ser(local[doc.id]);
        if (same) {
          delete this.meta.pending[k];
        } else if (col === 'entries') {
          this.conflicts.set(k, { col, id: doc.id, local: local[doc.id], remote: remoteVal, remoteU: doc.u, remoteDev: doc.dev, localU: this.now() });
          this.meta.known[k] = doc.u;
          continue;
        } else if (col === 'cards' && pending === 'put' && remoteVal && local[doc.id]) {
          const lr = Date.parse(String((local[doc.id] as { last_review?: string }).last_review ?? 0)) || 0;
          const rr = Date.parse(String((remoteVal as { last_review?: string }).last_review ?? 0)) || 0;
          if (lr >= rr) {
            this.meta.known[k] = doc.u; // keep ours; it goes up with the next push
            continue;
          }
          delete this.meta.pending[k];
        } else if (col === 'reviewLog') {
          delete this.meta.pending[k];
        } else {
          delete this.meta.pending[k]; // latest write wins
        }
      }
      this.meta.known[k] = doc.u;
      if (doc.del) dels.push(doc.id);
      else puts[doc.id] = remoteVal;
    }
    if (Object.keys(puts).length || dels.length) this.apply(col, puts, dels);
    this.persist();
    this.emit(Object.keys(this.meta.pending).length ? {} : { state: 'synced', lastSync: this.now() });
  }

  /** Writes remote records into the store without marking them as local changes. */
  private apply(col: Col, puts: Record<string, unknown>, dels: string[]) {
    const s = this.store.getState();
    let patch: AnyState;
    if (col === 'cards') {
      const cards = { ...(s.cards as Record<string, unknown>), ...puts };
      dels.forEach((id) => delete cards[id]);
      patch = { cards };
    } else if (col === 'settings') {
      patch = puts.main ? { settings: { ...(s.settings as object), ...(puts.main as object) } } : {};
    } else if (col === 'reviewLog') {
      const have = new Set(((s.reviewLog as { at: string; entryId: string }[]) ?? []).map(logId));
      const add = Object.values(puts).filter((r) => !have.has(logId(r as { at: string; entryId: string })));
      patch = { reviewLog: [...((s.reviewLog as unknown[]) ?? []), ...add].sort((a, b) => String((a as { at: string }).at).localeCompare(String((b as { at: string }).at))) };
    } else {
      const arr = ((s[col] as { id: string }[]) ?? []).filter((r) => !dels.includes(r.id));
      const idx = new Map(arr.map((r, i) => [r.id, i]));
      for (const [id, v] of Object.entries(puts)) {
        if (idx.has(id)) arr[idx.get(id)!] = v as { id: string };
        else arr.push(v as { id: string });
      }
      patch = { [col]: arr };
    }
    this.applying = true;
    try {
      this.store.setState(patch);
    } finally {
      this.applying = false;
    }
    this.takeSnapshot();
  }

  private schedulePush(delay = this.opts.debounceMs ?? 1500) {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.push(), delay);
  }

  private async push() {
    if (this.pushing) return this.schedulePush();
    const entries = Object.entries(this.meta.pending).filter(([k]) => !this.conflicts.has(k));
    if (!entries.length) {
      this.persist();
      this.emit({ state: this.conflicts.size ? 'synced' : 'synced', lastSync: this.now() });
      return;
    }
    this.pushing = true;
    const state = this.store.getState();
    const u = this.now();
    const ops = entries.slice(0, 400).map(([k, kind]) => {
      const [col, ...rest] = k.split('/');
      const id = rest.join('/');
      const val = recordsOf(state, col as Col)[id];
      const doc: RemoteDoc = kind === 'del' || val === undefined ? { id, u, dev: this.opts.device, del: true } : { id, u, dev: this.opts.device, d: ser(val) };
      this.meta.known[k] = u; // our own echo must not come back as a change
      return { col: col as Col, doc, k };
    });
    try {
      await this.remote.write(ops.map(({ col, doc }) => ({ col, doc })));
      for (const { k } of ops) if (this.meta.known[k] === u) delete this.meta.pending[k];
      this.persist();
      this.emit(Object.keys(this.meta.pending).length ? { state: 'syncing' } : { state: 'synced', lastSync: this.now(), error: undefined });
    } catch (e) {
      this.emit({ state: 'error', error: String((e as Error)?.message ?? e) });
      this.pushing = false;
      return this.schedulePush(10000);
    }
    this.pushing = false;
    if (Object.keys(this.meta.pending).some((k) => !this.conflicts.has(k))) this.schedulePush(0);
  }

  /** Learner's choice for a conflicted entry. */
  resolve(id: string, keep: 'local' | 'remote') {
    const k = key('entries', id);
    const c = this.conflicts.get(k);
    if (!c) return;
    this.conflicts.delete(k);
    if (keep === 'remote') {
      delete this.meta.pending[k];
      if (c.remote === undefined) this.apply('entries', {}, [id]);
      else this.apply('entries', { [id]: c.remote }, []);
    } else {
      this.meta.pending[k] = this.store.getState() && recordsOf(this.store.getState(), 'entries')[id] ? 'put' : 'del';
    }
    this.persist();
    this.emit({ state: 'syncing' });
    this.schedulePush(0);
  }

  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private persist() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.storage.save(this.meta);
    }, 300);
  }
}
