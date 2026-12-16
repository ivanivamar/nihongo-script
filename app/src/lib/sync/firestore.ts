import { collection, doc, onSnapshot, query, where, writeBatch, type Firestore } from 'firebase/firestore';

import type { Col, Remote, RemoteDoc } from './engine';

/** Firestore layout: users/{uid}/{collection}/{id} = { u, dev, d?, del? } */
export class FirestoreRemote implements Remote {
  constructor(
    private db: Firestore,
    private uid: string,
  ) {}

  subscribe(col: Col, since: number, onDocs: (docs: RemoteDoc[]) => void, onError: (e: unknown) => void) {
    const q = query(collection(this.db, 'users', this.uid, col), where('u', '>', since));
    return onSnapshot(
      q,
      (snap) => {
        const docs = snap
          .docChanges()
          .filter((c) => c.type !== 'removed')
          .map((c) => ({ id: c.doc.id, ...(c.doc.data() as Omit<RemoteDoc, 'id'>) }));
        if (docs.length) onDocs(docs);
      },
      onError,
    );
  }

  async write(ops: { col: Col; doc: RemoteDoc }[]) {
    for (let i = 0; i < ops.length; i += 400) {
      const batch = writeBatch(this.db);
      for (const { col, doc: d } of ops.slice(i, i + 400)) {
        const { id, ...rest } = d;
        const data = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined));
        batch.set(doc(this.db, 'users', this.uid, col, id), data);
      }
      await batch.commit();
    }
  }
}
