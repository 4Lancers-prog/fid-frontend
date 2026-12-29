import { api } from '../lib/api';

export type FieldType = 'text' | 'textarea' | 'number' | 'date' | 'select' | 'boolean' | 'file';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  placeholder?: string;
}

export interface ApplicationType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  category?: string;
  fields: FieldDef[];
  requiredDocuments: string[];
  chargePaise: number;
  rejectionFeePaise?: number;
  enabled: boolean;
  createdAt: string;
}

export interface SubmissionDoc {
  fieldKey?: string;
  label?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  data: string;
}

export interface Submission {
  id: string;
  applicationType: string;
  typeName: string;
  typeSlug: string;
  values: Record<string, unknown>;
  documents: SubmissionDoc[];
  certificate?: { fileName?: string; mimeType?: string; data?: string; uploadedAt?: string } | null;
  chargedPaise?: number;
  rejectionFeePaise?: number;
  refunded?: boolean;
  refundedAt?: string;
  status: string;
  remarks?: string;
  decidedAt?: string;
  createdBy: string;
  operatorName?: string;
  operatorPhone?: string;
  createdAt: string;
}

export interface TypeInput {
  name: string;
  description?: string;
  category?: string;
  fields: Array<Omit<FieldDef, 'key'> & { key?: string }>;
  requiredDocuments?: string[];
  chargeRupees?: number;
  rejectionFeeRupees?: number;
  enabled?: boolean;
}

export const applicationTypesApi = {
  list: async (): Promise<ApplicationType[]> => (await api.get('/application-types')).data.data,
  get: async (id: string): Promise<ApplicationType> => (await api.get(`/application-types/${id}`)).data.data,
  create: async (payload: TypeInput): Promise<ApplicationType> => (await api.post('/application-types', payload)).data.data,
  update: async (id: string, payload: Partial<TypeInput>): Promise<ApplicationType> => (await api.patch(`/application-types/${id}`, payload)).data.data,
  remove: async (id: string): Promise<{ id: string }> => (await api.delete(`/application-types/${id}`)).data.data,
  submit: async (typeId: string, payload: { values: Record<string, unknown>; documents?: Array<{ fieldKey?: string; label?: string; fileName: string; data: string }> }): Promise<Submission> =>
    (await api.post(`/application-types/${typeId}/submissions`, payload)).data.data,
};

export const submissionsApi = {
  list: async (params: { typeSlug?: string; status?: string; page?: number; limit?: number } = {}): Promise<{ items: Submission[]; total: number; page: number; limit: number }> =>
    (await api.get('/custom-applications', { params })).data.data,
  get: async (id: string): Promise<Submission> => (await api.get(`/custom-applications/${id}`)).data.data,
  updateStatus: async (
    id: string,
    status: string,
    remarks?: string,
    certificate?: { fileName?: string; mimeType?: string; data: string } | null,
  ): Promise<Submission> =>
    (await api.patch(`/custom-applications/${id}/status`, { status, remarks, certificate })).data.data,
};
