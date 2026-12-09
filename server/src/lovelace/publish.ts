import type { Db } from '../db/db.js';
import { HaAuthError, type HaClient } from '../ha/client.js';
import type { Dashboard } from '../model/types.js';
import { generateLovelace } from './generate.js';
import { GLASS_PRESETS, type GlassPreset } from './presets.js';

export class HaUnavailableError extends Error {
  constructor(msg = 'Home Assistant is unavailable') { super(msg); this.name = 'HaUnavailableError'; }
}
export class UnmanagedDashboardError extends Error {
  constructor(path: string) { super(`dashboard '${path}' is not managed by the builder; refusing to overwrite`); this.name = 'UnmanagedDashboardError'; }
}
export const MANAGED_PREFIX = 'builder-';
export interface PublishDeps { db: Db; preset?: GlassPreset; knownEntities?: Set<string> }
interface HaDashboardEntry { url_path: string; mode?: string; [k: string]: unknown }

export function managedUrlPath(d: Dashboard): string { return MANAGED_PREFIX + d.slug; }

async function ha_<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) {
    if (e instanceof HaAuthError) throw e;
    throw new HaUnavailableError((e as Error).message);
  }
}

export async function publish(ha: HaClient, d: Dashboard, deps: PublishDeps): Promise<{ backupId: number }> {
  const urlPath = managedUrlPath(d);
  const preset = deps.preset ?? GLASS_PRESETS['glass-dark'];
  const config = generateLovelace(d, preset, deps.knownEntities);

  const list = await ha_(() => ha.call<HaDashboardEntry[]>('lovelace/dashboards/list'));
  const existing = list.find(x => x.url_path === urlPath);
  if (!urlPath.startsWith(MANAGED_PREFIX) || (existing && existing.mode && existing.mode !== 'storage')) throw new UnmanagedDashboardError(urlPath);

  let previous: unknown = null;
  if (existing) {
    try { previous = await ha.call('lovelace/config', { url_path: urlPath, force: false }); }
    catch (e) {
      if (e instanceof HaAuthError) throw e;
      if (!/not.?found/i.test((e as Error).message)) throw new HaUnavailableError((e as Error).message);
    }
  }
  // backup is stored before anything is written to HA
  const backupId = Number(deps.db.prepare('INSERT INTO backups(dashboard_id, config) VALUES (?, ?)').run(d.id, JSON.stringify(previous)).lastInsertRowid);
  if (!existing) await ha_(() => ha.call('lovelace/dashboards/create', { url_path: urlPath, title: d.title, require_admin: false, show_in_sidebar: true }));
  await ha_(() => ha.call('lovelace/config/save', { url_path: urlPath, config }));
  return { backupId };
}
