import { db } from '../db.js';

const MIN_PORT = 20000;
const MAX_PORT = 29999;

export function allocatePort() {
  const used = new Set(
    db.prepare('SELECT port FROM sites WHERE port IS NOT NULL').all().map((r) => r.port)
  );
  for (let p = MIN_PORT; p <= MAX_PORT; p++) {
    if (!used.has(p)) return p;
  }
  throw new Error('no free port available');
}
