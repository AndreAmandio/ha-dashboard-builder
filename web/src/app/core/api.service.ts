import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import type { DashboardModel } from '../editor/model';

export interface HaEntity { entity_id: string; name?: string | null; original_name?: string | null; area_id?: string | null; [k: string]: unknown }
export interface HaArea { area_id: string; name: string }
export interface Dashboard { id: string; slug: string; title: string; views: unknown[] }
export type NewDashboard = Pick<Dashboard, 'slug' | 'title'> & Partial<Dashboard>;

export interface TemplateInfo { name: string; title: string; builtin: boolean }
export interface LovelaceDashboardInfo { url_path: string | null; title: string; mode?: string }

// All URLs are relative (no leading slash): the app is served under a variable HA ingress path.
@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);
  entities(): Observable<HaEntity[]> { return this.http.get<HaEntity[]>('api/entities'); }
  areas(): Observable<HaArea[]> { return this.http.get<HaArea[]>('api/areas'); }
  dashboards(): Observable<Dashboard[]> { return this.http.get<Dashboard[]>('api/dashboards'); }
  createDashboard(d: NewDashboard): Observable<Dashboard> { return this.http.post<Dashboard>('api/dashboards', d); }
  getDashboard(id: string): Observable<DashboardModel> { return this.http.get<DashboardModel>(`api/dashboards/${encodeURIComponent(id)}`); }
  saveDashboard(d: DashboardModel): Observable<DashboardModel> { return this.http.put<DashboardModel>(`api/dashboards/${encodeURIComponent(d.id)}`, d); }
  publish(id: string): Observable<unknown> { return this.http.post(`api/dashboards/${encodeURIComponent(id)}/publish`, {}); }
  deleteDashboard(id: string): Observable<void> { return this.http.delete<void>(`api/dashboards/${encodeURIComponent(id)}`); }
  templates(): Observable<TemplateInfo[]> { return this.http.get<TemplateInfo[]>('api/templates'); }
  instantiateTemplate(name: string, title?: string): Observable<Dashboard> { return this.http.post<Dashboard>(`api/templates/${encodeURIComponent(name)}/instantiate`, title ? { title } : {}); }
  saveAsTemplate(dashboardId: string, title?: string): Observable<TemplateInfo> { return this.http.post<TemplateInfo>('api/templates', { dashboardId, ...(title ? { title } : {}) }); }
  lovelaceDashboards(): Observable<LovelaceDashboardInfo[]> { return this.http.get<LovelaceDashboardInfo[]>('api/lovelace-dashboards'); }
  importFromHa(urlPath: string): Observable<Dashboard> { return this.http.post<Dashboard>('api/import', { urlPath }); }
}
