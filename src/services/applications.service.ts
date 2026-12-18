import { api } from '../lib/api';
import type { Paginated, ServiceApplication, ApplicationStatus } from '../types';

export interface ListParams {
  search?: string;
  status?: string;
  page?: number;
  limit?: number;
}

/** Some backend responses carry only Mongo's `_id` (no `id`). Make sure every record has `id`. */
function withId<T extends ServiceApplication>(r: T): T {
  if (!r || typeof r !== 'object') return r;
  const id = r.id || (r._id ? String(r._id) : '');
  return { ...r, id };
}

/** Rejects early with a clear message instead of calling `/path/undefined` (→ "identifier is not valid"). */
function requireId(id: string | undefined): string {
  if (!id || id === 'undefined' || id === 'null') {
    throw { code: 'BAD_ID', message: 'This record has no valid ID. Refresh the page and try again.', status: 0 };
  }
  return id;
}

/** Builds a typed CRUD client for a service-application endpoint. */
export function makeModuleApi(basePath: string) {
  return {
    list: async (params: ListParams = {}): Promise<Paginated<ServiceApplication>> => {
      const res = await api.get(basePath, { params });
      const page = res.data.data as Paginated<ServiceApplication>;
      return { ...page, items: (page.items ?? []).map(withId) };
    },
    getOne: async (id: string): Promise<ServiceApplication> => {
      // Returns the record with its attached documents populated (file data included) for review.
      const res = await api.get(`${basePath}/${requireId(id)}`);
      return withId(res.data.data);
    },
    create: async (input: Record<string, unknown>): Promise<ServiceApplication> => {
      const res = await api.post(basePath, input);
      return withId(res.data.data);
    },
    update: async (id: string, input: Record<string, unknown>): Promise<ServiceApplication> => {
      const res = await api.patch(`${basePath}/${requireId(id)}`, input);
      return withId(res.data.data);
    },
    updateStatus: async (
      id: string,
      status: ApplicationStatus,
      remarks?: string,
      certificate?: { fileName: string; mimeType: string; data: string },
    ): Promise<ServiceApplication> => {
      const res = await api.patch(`${basePath}/${requireId(id)}/status`, { status, remarks, certificate });
      return withId(res.data.data);
    },
  };
}

export type ModuleApi = ReturnType<typeof makeModuleApi>;
