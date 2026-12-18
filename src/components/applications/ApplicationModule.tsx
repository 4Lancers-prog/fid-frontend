import { useState, useEffect, useCallback, useRef, ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodType } from 'zod';
import { Plus, Search, Pencil, Eye, FileText, Download, Upload, X } from 'lucide-react';
import type { ModuleApi } from '../../services/applications.service';
import type { ServiceApplication, ApplicationStatus, FieldError, UserRole } from '../../types';
import { normaliseError } from '../../lib/api';
import { documentsApi, type DocumentMeta, formatBytes, validateDocFile, fileToDataUrl } from '../../services/documents.service';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { Select } from '../common/Select';
import { TextArea } from '../common/TextArea';
import { FormField } from '../common/FormField';
import { Modal } from '../common/Modal';
import { Alert } from '../common/Alert';
import { EmptyState } from '../common/EmptyState';
import { FullPageLoader } from '../common/Spinner';
import { StatusBadge, STATUS_OPTIONS } from '../common/StatusBadge';
import { useAuthStore } from '../../store/authStore';
import { serviceSettingsApi } from '../../services/admin.service';

export interface FieldConfig {
  name: string;
  label: string;
  type: 'text' | 'number' | 'tel' | 'email' | 'textarea' | 'select' | 'date';
  options?: { value: string; label: string }[];
  placeholder?: string;
  required?: boolean;
  full?: boolean;
}

export interface ColumnConfig {
  key: string;
  label: string;
  render?: (row: ServiceApplication) => ReactNode;
}

interface Props {
  title: string;
  description: string;
  api: ModuleApi;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: ZodType<any>;
  fields: FieldConfig[];
  columns: ColumnConfig[];
  createRoles: UserRole[];
  createLabel?: string;
  /** Documents that must be uploaded with every new application (e.g. RC, Aadhaar). */
  requiredUploads?: RequiredUpload[];
  /** Optional alternative: one file that contains all the required documents together. */
  combinedUpload?: RequiredUpload;
  /** Settings key of this service (vehicle / trailer / loan): its admin-set price is shown on the Pay button. */
  serviceType?: string;
}

export interface RequiredUpload {
  category: string; // stored as the document's category, shown to the admin
  label: string;
  optional?: boolean; // show without the red * (used by custom forms for optional file fields)
}

const LIMIT = 10;

/** ₹ amount without needless decimals: 399 → "399", 5.5 → "5.50". */
function formatRupees(r: number): string {
  return Number.isInteger(r) ? r.toLocaleString('en-IN') : r.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function ApplicationModule({ title, description, api, schema, fields, columns, createRoles, createLabel, requiredUploads, combinedUpload, serviceType }: Props) {
  const hasRole = useAuthStore((s) => s.hasRole);
  // Download the admin-uploaded certificate straight from the list (the list omits the file data,
  // so fetch the full record first).
  const [certLoadingId, setCertLoadingId] = useState<string | null>(null);
  const [certError, setCertError] = useState<string | null>(null);
  const downloadCertificate = async (row: ServiceApplication) => {
    setCertLoadingId(row.id);
    setCertError(null);
    try {
      const full = await api.getOne(row.id);
      const cert = full.certificate;
      if (!cert?.data) throw new Error('The certificate file could not be found. Please open the application and try again.');
      const a = document.createElement('a');
      a.href = cert.data;
      a.download = cert.fileName || 'certificate';
      a.click();
    } catch (e) {
      setCertError(normaliseError(e).message);
    } finally {
      setCertLoadingId(null);
    }
  };
  const canCreate = hasRole(...createRoles);
  const canEditStatus = hasRole('admin', 'operator'); // operators can edit their own; admins all

  const [data, setData] = useState<{ items: ServiceApplication[]; total: number } | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [statusTarget, setStatusTarget] = useState<ServiceApplication | null>(null);
  const [viewTarget, setViewTarget] = useState<ServiceApplication | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setListError(null);
    try {
      const res = await api.list({
        search: search.trim() || undefined,
        status: statusFilter || undefined,
        page,
        limit: LIMIT,
      });
      setData(res);
    } catch (e) {
      setListError(normaliseError(e).message);
    } finally {
      setLoading(false);
    }
  }, [api, search, statusFilter, page]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  };

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-800">{title}</h1>
          <p className="text-sm text-slate-500">{description}</p>
        </div>
        {canCreate && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" /> {createLabel ?? 'New'}
          </Button>
        )}
      </div>

      {toast && (
        <div className="mb-4">
          <Alert tone="success">{toast}</Alert>
        </div>
      )}

      <Card className="mb-4">
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              placeholder="Search…"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
              className="pl-9"
            />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setPage(1);
              setStatusFilter(e.target.value);
            }}
            className="max-w-[200px]"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {certError && (
        <div className="mb-3">
          <Alert tone="error">{certError}</Alert>
        </div>
      )}
      {listError ? (
        <Alert tone="error">{listError}</Alert>
      ) : loading && !data ? (
        <FullPageLoader label="Loading…" />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          title="No records found"
          description={search || statusFilter ? 'No records match your filters.' : 'Create your first record to get started.'}
          action={canCreate ? <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> {createLabel ?? 'New'}</Button> : undefined}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  {columns.map((col) => (
                    <th key={col.key} className="px-4 py-3 font-semibold">
                      {col.label}
                    </th>
                  ))}
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data?.items.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    {columns.map((col) => (
                      <td key={col.key} className="px-4 py-3 text-slate-700">
                        {col.render ? col.render(row) : String(row[col.key] ?? '—')}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      <StatusBadge status={row.status} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {row.certificate?.fileName && (
                          <button
                            onClick={() => downloadCertificate(row)}
                            disabled={certLoadingId === row.id}
                            title={`Download ${row.certificate.fileName}`}
                            className="inline-flex items-center gap-1 rounded-md border border-green-200 bg-green-50 px-2 py-1 text-xs font-semibold text-green-700 hover:bg-green-100 disabled:opacity-60"
                          >
                            <Download className="h-3 w-3" /> {certLoadingId === row.id ? 'Downloading…' : 'Certificate'}
                          </button>
                        )}
                        <button
                          onClick={() => setViewTarget(row)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                        >
                          <Eye className="h-3 w-3" /> View
                        </button>
                        {canEditStatus && (
                          <button
                            onClick={() => setStatusTarget(row)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                          >
                            <Pencil className="h-3 w-3" /> Status
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm text-slate-500">
            <span>
              {data?.total ?? 0} record(s) · page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <Button variant="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                Previous
              </Button>
              <Button variant="ghost" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      <CreateModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={createLabel ?? 'New record'}
        api={api}
        schema={schema}
        fields={fields}
        requiredUploads={requiredUploads}
        combinedUpload={combinedUpload}
        serviceType={serviceType}
        onCreated={() => {
          setCreateOpen(false);
          setPage(1);
          load();
          showToast('Record created successfully.');
        }}
      />

      <StatusModal
        target={statusTarget}
        api={api}
        onClose={() => setStatusTarget(null)}
        onUpdated={() => {
          setStatusTarget(null);
          load();
          showToast('Status updated.');
        }}
      />

      <DetailModal target={viewTarget} api={api} columns={columns} fields={fields} onClose={() => setViewTarget(null)} />
    </div>
  );
}

interface AppDocument {
  _id?: string;
  id?: string;
  fileName: string;
  mimeType: string;
  sizeBytes?: number;
  category?: string;
  data?: string;
  createdAt?: string;
}

/** Read-only detail view: full application details + the documents the operator attached. */
export function DetailModal({
  target,
  api,
  columns,
  fields,
  onClose,
}: {
  target: ServiceApplication | null;
  api: ModuleApi;
  columns: ColumnConfig[];
  fields: FieldConfig[];
  onClose: () => void;
}) {
  const [record, setRecord] = useState<ServiceApplication | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!target) { setRecord(null); setError(null); return; }
    setLoading(true); setError(null);
    api
      .getOne(target.id)
      .then(setRecord)
      .catch((e) => setError(normaliseError(e).message))
      .finally(() => setLoading(false));
  }, [target, api]);

  const docs: AppDocument[] = (record?.documents as AppDocument[] | undefined) ?? [];

  // Build a readable label map from the configured columns + form fields.
  const labelFor = (key: string) =>
    columns.find((c) => c.key === key)?.label ?? fields.find((f) => f.name === key)?.label ?? key;

  // Fields worth showing in the detail panel (skip internal/large ones).
  const SKIP = new Set(['id', '_id', '__v', 'documents', 'status', 'createdBy', 'updatedBy', 'assignedTo', 'farmer']);
  const entries = record
    ? Object.entries(record).filter(([k, v]) => !SKIP.has(k) && v !== undefined && v !== null && typeof v !== 'object')
    : [];

  return (
    <Modal open={!!target} onClose={onClose} title="Application details" widthClass="max-w-2xl">
      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Loading…</p>
      ) : error ? (
        <Alert tone="error">{error}</Alert>
      ) : record ? (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <StatusBadge status={record.status} />
            {record.createdAt && <span className="text-xs text-slate-400">Submitted {new Date(record.createdAt).toLocaleString()}</span>}
          </div>

          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {entries.map(([k, v]) => (
              <div key={k} className="flex flex-col border-b border-slate-100 py-1">
                <span className="text-xs font-medium uppercase text-slate-400">{labelFor(k)}</span>
                <span className="text-sm text-slate-700">{String(v)}</span>
              </div>
            ))}
          </div>

          {record.certificate && record.certificate.data ? (
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700">
                <FileText className="h-4 w-4" /> Certificate
              </p>
              <a
                href={record.certificate.data}
                download={record.certificate.fileName || 'certificate'}
                className="inline-flex items-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100"
              >
                <Download className="h-4 w-4" /> Download certificate{record.certificate.fileName ? ` (${record.certificate.fileName})` : ''}
              </a>
            </div>
          ) : null}

          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700">
              <FileText className="h-4 w-4" /> Attached documents ({docs.length})
            </p>
            {docs.length === 0 ? (
              <p className="text-sm text-slate-500">No documents were attached to this application.</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {docs.map((d) => {
                  const isImage = d.mimeType?.startsWith('image/');
                  return (
                    <div key={d._id ?? d.id ?? d.fileName} className="rounded-lg border border-slate-200 p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-700" title={d.fileName}>{d.fileName}</span>
                        {d.category && <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] uppercase text-slate-500">{d.category}</span>}
                      </div>
                      {d.data && isImage ? (
                        <a href={d.data} target="_blank" rel="noreferrer">
                          <img src={d.data} alt={d.fileName} className="h-32 w-full rounded-md object-contain bg-slate-50" />
                        </a>
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded-md bg-slate-50 text-slate-400"><FileText className="h-8 w-8" /></div>
                      )}
                      {d.data && (
                        <a
                          href={d.data}
                          download={d.fileName}
                          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                        >
                          <Download className="h-3 w-3" /> Open / download
                        </a>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

/** One required document slot (e.g. "RC (vehicle)") in the new-application form. */
export function RequiredUploadBox({
  upload,
  value,
  error,
  onPick,
  onRemove,
}: {
  upload: RequiredUpload;
  value?: { file: File; dataUrl: string };
  error?: string;
  onPick: (file: File) => void;
  onRemove: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const isImage = value?.file.type.startsWith('image/');
  return (
    <div className={`rounded-lg border bg-white p-2.5 ${error ? 'border-red-300' : 'border-slate-200'}`}>
      <p className="mb-1.5 text-xs font-semibold text-slate-700">{upload.label} {!upload.optional && <span className="text-red-500">*</span>}</p>
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,application/pdf"
        className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onPick(f); }}
      />
      {value ? (
        <div className="flex items-center gap-2">
          {isImage ? (
            <img src={value.dataUrl} alt={upload.label} className="h-12 w-16 rounded object-cover" />
          ) : (
            <div className="flex h-12 w-16 items-center justify-center rounded bg-slate-100 text-slate-400"><FileText className="h-5 w-5" /></div>
          )}
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-slate-700" title={value.file.name}>{value.file.name}</p>
            <p className="text-[11px] text-slate-400">{formatBytes(value.file.size)}</p>
          </div>
          <button type="button" onClick={() => inputRef.current?.click()} className="text-xs font-medium text-brand-600 hover:underline">Change</button>
          <button type="button" onClick={onRemove} aria-label={`Remove ${upload.label}`} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-red-500"><X className="h-3.5 w-3.5" /></button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-slate-300 px-3 py-3 text-xs font-medium text-slate-600 hover:border-brand-400 hover:bg-brand-50"
        >
          <Upload className="h-4 w-4" /> Upload {upload.label}
        </button>
      )}
      {error && <p className="mt-1 text-[11px] text-red-600">{error}</p>}
    </div>
  );
}

function CreateModal({
  open,
  onClose,
  title,
  api,
  schema,
  fields,
  requiredUploads = [],
  combinedUpload,
  serviceType,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  api: ModuleApi;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: ZodType<any>;
  fields: FieldConfig[];
  requiredUploads?: RequiredUpload[];
  combinedUpload?: RequiredUpload;
  serviceType?: string;
  onCreated: () => void;
}) {
  // Admin-set price for this service, loaded fresh every time the form opens (so price changes
  // made by the admin show up immediately). null = not loaded / unknown.
  const [feeRupees, setFeeRupees] = useState<number | null>(null);
  const isPrivileged = useAuthStore((s) => s.hasRole('admin', 'super_admin'));
  // 'separate' = one file per document; 'combined' = a single file containing all of them.
  const [uploadMode, setUploadMode] = useState<'separate' | 'combined'>('separate');
  const activeUploads = uploadMode === 'combined' && combinedUpload ? [combinedUpload] : requiredUploads;
  const [formError, setFormError] = useState<string | null>(null);
  // Files picked in the required-upload boxes (RC, Aadhaar …), keyed by category.
  const [uploads, setUploads] = useState<Record<string, { file: File; dataUrl: string }>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  // Already-uploaded document ids (so a retry after a failed submit doesn't upload twice).
  const uploadedIds = useRef<Record<string, { file: File; id: string }>>({});
  const [docs, setDocs] = useState<DocumentMeta[]>([]);
  const [selectedDocs, setSelectedDocs] = useState<Record<string, boolean>>({});
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } = useForm<Record<string, any>>({ resolver: zodResolver(schema as never) });

  useEffect(() => {
    if (open) {
      reset();
      setFormError(null);
      setSelectedDocs({});
      setUploads({});
      setUploadErrors({});
      setUploadMode('separate');
      setFeeRupees(null);
      if (serviceType) {
        serviceSettingsApi
          .get()
          .then((r) => setFeeRupees(Number(r.serviceCharges?.[serviceType] ?? 0) / 100))
          .catch(() => setFeeRupees(null));
      }
      uploadedIds.current = {};
      documentsApi.list().then((r) => setDocs(r.items)).catch(() => setDocs([]));
    }
  }, [open, reset, serviceType]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onSubmit = async (values: Record<string, any>) => {
    setFormError(null);
    const missing = activeUploads.filter((u) => !uploads[u.category]);
    if (missing.length) {
      setUploadErrors(Object.fromEntries(missing.map((u) => [u.category, `Please upload the ${u.label}.`])));
      setFormError(`Please upload: ${missing.map((u) => u.label).join(', ')}.`);
      return;
    }
    const documents = Object.keys(selectedDocs).filter((id) => selectedDocs[id]);
    try {
      // Upload the required documents first, tagged with their type, then attach them.
      for (const u of activeUploads) {
        const picked = uploads[u.category];
        const done = uploadedIds.current[u.category];
        if (done && done.file === picked.file) {
          documents.push(done.id);
          continue;
        }
        const meta = await documentsApi.create({ fileName: picked.file.name, data: picked.dataUrl, category: u.category });
        uploadedIds.current[u.category] = { file: picked.file, id: meta.id };
        documents.push(meta.id);
      }
      await api.create({ ...values, documents });
      onCreated();
    } catch (e) {
      const err = normaliseError(e);
      err.fields?.forEach((fe: FieldError) => setError(fe.field, { message: fe.message }));
      setFormError(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title={title} widthClass="max-w-2xl">
      {formError && (
        <div className="mb-4">
          <Alert tone="error">{formError}</Alert>
        </div>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="grid gap-x-4 sm:grid-cols-2">
          {fields.map((f) => {
            const error = errors[f.name]?.message as string | undefined;
            return (
              <div key={f.name} className={f.full || f.type === 'textarea' ? 'sm:col-span-2' : ''}>
                <FormField label={f.label} htmlFor={f.name} required={f.required} error={error}>
                  {f.type === 'select' ? (
                    <Select id={f.name} hasError={!!error} defaultValue="" {...register(f.name)}>
                      <option value="" disabled>
                        Select…
                      </option>
                      {f.options?.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </Select>
                  ) : f.type === 'textarea' ? (
                    <TextArea id={f.name} rows={2} hasError={!!error} placeholder={f.placeholder} {...register(f.name)} />
                  ) : (
                    <Input
                      id={f.name}
                      type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : f.type === 'tel' ? 'tel' : f.type === 'email' ? 'email' : 'text'}
                      hasError={!!error}
                      placeholder={f.placeholder}
                      {...register(f.name)}
                    />
                  )}
                </FormField>
              </div>
            );
          })}
        </div>
        {requiredUploads.length > 0 && (
          <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50/40 p-3">
            <p className="mb-2 text-sm font-bold text-slate-700">Upload documents <span className="text-red-500">*</span></p>
            {combinedUpload && (
              <div className="mb-3 flex flex-wrap gap-2 text-xs">
                {([
                  ['separate', `Separate files (${requiredUploads.map((u) => u.category).join(' & ')})`],
                  ['combined', `Both in one file`],
                ] as const).map(([mode, text]) => (
                  <label
                    key={mode}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-medium ${uploadMode === mode ? 'border-brand-500 bg-white text-brand-700' : 'border-slate-200 bg-white text-slate-600'}`}
                  >
                    <input
                      type="radio"
                      name="upload-mode"
                      checked={uploadMode === mode}
                      onChange={() => { setUploadMode(mode); setUploadErrors({}); setFormError(null); }}
                      className="h-3.5 w-3.5"
                    />
                    {text}
                  </label>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {activeUploads.map((u) => (
                <RequiredUploadBox
                  key={u.category}
                  upload={u}
                  value={uploads[u.category]}
                  error={uploadErrors[u.category]}
                  onPick={async (file) => {
                    const err = validateDocFile(file);
                    if (err) { setUploadErrors((p) => ({ ...p, [u.category]: err })); return; }
                    try {
                      const dataUrl = await fileToDataUrl(file);
                      setUploads((p) => ({ ...p, [u.category]: { file, dataUrl } }));
                      setUploadErrors((p) => { const n = { ...p }; delete n[u.category]; return n; });
                    } catch (e) {
                      setUploadErrors((p) => ({ ...p, [u.category]: normaliseError(e).message }));
                    }
                  }}
                  onRemove={() => setUploads((p) => { const n = { ...p }; delete n[u.category]; return n; })}
                />
              ))}
            </div>
            <p className="mt-2 text-xs text-slate-500">JPG, PNG or PDF, up to 8 MB each. On a phone you can take a photo directly.</p>
          </div>
        )}
        <div className="mt-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-sm font-bold text-slate-700">Attach documents (optional)</p>
          {docs.length === 0 ? (
            <p className="text-xs text-slate-500">You have no saved documents yet. Upload Aadhaar, PAN, RC etc. in the Document Scanner — they'll appear here to attach.</p>
          ) : (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {docs.map((d) => (
                <label key={d.id} className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                  <input
                    type="checkbox"
                    checked={!!selectedDocs[d.id]}
                    onChange={(e) => setSelectedDocs((p) => ({ ...p, [d.id]: e.target.checked }))}
                    className="h-3.5 w-3.5 rounded border-slate-300"
                  />
                  <span className="truncate font-medium text-slate-700">{d.category ? `${d.category} · ` : ''}{d.fileName}</span>
                  <span className="ml-auto text-slate-400">{formatBytes(d.sizeBytes)}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {feeRupees !== null && feeRupees > 0 && (
          <p className="mt-3 text-right text-xs text-slate-500">
            {isPrivileged
              ? `Service fee ₹${formatRupees(feeRupees)} — admins are not charged.`
              : `₹${formatRupees(feeRupees)} will be deducted from your wallet.`}
          </p>
        )}
        <div className="mt-3 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" loading={isSubmitting}>
            {feeRupees === null
              ? 'Pay'
              : feeRupees > 0 && !isPrivileged
                ? `Pay ₹${formatRupees(feeRupees)}`
                : 'Submit'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function StatusModal({
  target,
  api,
  onClose,
  onUpdated,
}: {
  target: ServiceApplication | null;
  api: ModuleApi;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [status, setStatus] = useState<ApplicationStatus>('new');
  const [cert, setCert] = useState<{ fileName: string; mimeType: string; data: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setStatus(target.status);
      setCert(null);
      setError(null);
    }
  }, [target]);

  const onPickCertificate = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError('Certificate file is too large (max 8 MB).');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setCert({ fileName: file.name, mimeType: file.type || 'application/octet-stream', data: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const save = async () => {
    if (!target) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateStatus(target.id, status, undefined, cert ?? undefined);
      onUpdated();
    } catch (e) {
      setError(normaliseError(e).message);
    } finally {
      setSaving(false);
    }
  };

  const existingCert = target?.certificate && target.certificate.data ? target.certificate : null;

  return (
    <Modal open={!!target} onClose={onClose} title="Update status">
      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <FormField label="Status" htmlFor="status">
        <Select id="status" value={status} onChange={(e) => setStatus(e.target.value as ApplicationStatus)}>
          {STATUS_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      </FormField>
      <FormField label="Upload certificate" htmlFor="certificate" hint="Attach the final certificate (PDF, JPG or PNG, up to 8 MB). The operator can download it from the application.">
        <input
          id="certificate"
          type="file"
          accept="application/pdf,image/jpeg,image/png,image/jpg"
          onChange={onPickCertificate}
          className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-brand-700 hover:file:bg-brand-100"
        />
      </FormField>
      {cert ? (
        <p className="-mt-2 mb-2 text-xs text-green-600">Selected: {cert.fileName}</p>
      ) : existingCert ? (
        <a href={existingCert.data} download={existingCert.fileName || 'certificate'} className="-mt-2 mb-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline">
          <Download className="h-3 w-3" /> A certificate is already uploaded — download
        </a>
      ) : null}
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={save} loading={saving}>
          Save
        </Button>
      </div>
    </Modal>
  );
}
