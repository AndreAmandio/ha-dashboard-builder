import Database from 'better-sqlite3';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Dashboard, DashboardRepo } from '../model/types.js';
import { validateDashboard } from '../model/validate.js';

export type Db = Database.Database;
const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), 'migrations');

export function openDb(path: string = process.env.BUILDER_DB ?? '/data/builder.db', migrationsDir = MIGRATIONS_DIR): Db {
  const db = new Database(path);
  db.pragma('foreign_keys = ON');
  runMigrations(db, migrationsDir);
  return db;
}

export function runMigrations(db: Db, dir = MIGRATIONS_DIR): number[] {
  db.exec('CREATE TABLE IF NOT EXISTS schema_version (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL DEFAULT (datetime(\'now\')))');
  const done = new Set((db.prepare('SELECT version FROM schema_version').all() as { version: number }[]).map(r => r.version));
  const files = readdirSync(dir).filter(f => /^\d+_.*\.sql$/.test(f)).sort();
  const applied: number[] = [];
  for (const f of files) {
    const version = parseInt(f, 10);
    if (done.has(version)) continue;
    const sql = readFileSync(join(dir, f), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO schema_version(version, name) VALUES (?, ?)').run(version, f);
    })();
    applied.push(version);
  }
  return applied;
}

export function createDashboardRepo(db: Db): DashboardRepo {
  return {
    list: () => (db.prepare('SELECT data FROM dashboards ORDER BY title').all() as { data: string }[]).map(r => JSON.parse(r.data)),
    get: id => {
      const r = db.prepare('SELECT data FROM dashboards WHERE id = ?').get(id) as { data: string } | undefined;
      return r ? (JSON.parse(r.data) as Dashboard) : undefined;
    },
    save: d => {
      const v = validateDashboard(d);
      if (!v.ok) throw new Error('invalid dashboard: ' + v.errors.join('; '));
      db.prepare(`INSERT INTO dashboards(id, slug, title, data) VALUES (@id, @slug, @title, @data)
        ON CONFLICT(id) DO UPDATE SET slug=excluded.slug, title=excluded.title, data=excluded.data, updated_at=datetime('now')`)
        .run({ id: d.id, slug: d.slug, title: d.title, data: JSON.stringify(d) });
    },
    delete: id => { db.prepare('DELETE FROM dashboards WHERE id = ?').run(id); },
  };
}
