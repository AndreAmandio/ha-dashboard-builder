import { describe, it, expect } from 'vitest';
import { openDb, runMigrations, createDashboardRepo } from '../src/db/db.js';
import type { Dashboard } from '../src/model/types.js';
const d = (id: string, slug: string): Dashboard => ({ id, slug, title: slug, views: [{ id: id + 'v', title: 'V', sections: [{ id: id + 's', title: 'S', areaId: 'sala', cards: [{ id: id + 'c', type: 'raw', raw: { type: 'markdown' } }] }] }] });
describe('db', () => {
  it('runs migrations once and records version', () => {
    const db = openDb(':memory:');
    expect(db.prepare('SELECT version FROM schema_version').all()).toEqual([{ version: 1 }, { version: 2 }, { version: 3 }]);
    expect(runMigrations(db)).toEqual([]);
    expect(db.prepare('SELECT count(*) c FROM schema_version').get()).toEqual({ c: 3 });
  });
  it('round-trips and deletes', () => {
    const repo = createDashboardRepo(openDb(':memory:'));
    repo.save(d('a', 'casa'));
    expect(repo.get('a')).toEqual(d('a', 'casa'));
    expect(repo.list()).toHaveLength(1);
    repo.delete('a');
    expect(repo.get('a')).toBeUndefined();
  });
  it('rejects duplicate slug and invalid slug', () => {
    const repo = createDashboardRepo(openDb(':memory:'));
    repo.save(d('a', 'casa'));
    expect(() => repo.save(d('b', 'casa'))).toThrow();
    expect(() => repo.save(d('c', 'Bad Slug'))).toThrow();
  });
});
