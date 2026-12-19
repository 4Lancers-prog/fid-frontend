import { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Eye, FileText, Download, GripVertical, Upload, Search } from 'lucide-react';
import {
  applicationTypesApi,
  submissionsApi,
  ApplicationType,
  Submission,
  FieldType,
  TypeInput,
} from '../../services/applicationTypes.service';
import { normaliseError } from '../../lib/api';
import { FIXED_HUBS, categorySlug } from '../../lib/category';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { TextArea } from '../../components/common/TextArea';
import { Select } from '../../components/common/Select';
import { Modal } from '../../components/common/Modal';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { StatusBadge } from '../../components/common/StatusBadge';
import type { ApplicationStatus } from '../../types';
import { FullPageLoader } from '../../components/common/Spinner';

const FIELD_TYPE_OPTIONS: { value: FieldType; label: string }[] = [
  { value: 'text', label: 'Short text' },
  { value: 'textarea', label: 'Long text' },
  { value: 'number', label: 'Number' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Dropdown' },
  { value: 'boolean', label: 'Yes / No' },
  { value: 'file', label: 'File upload' },
];

const STATUSES = ['pending', 'in_progress', 'approved', 'rejected', 'completed'];

export function ApplicationTypesTab() {
  const [view, setView] = useState<'types' | 'submissions'>('types');
  return (
    <div>
      <div className="mb-4 inline-flex rounded-lg border border-slate-200 p-1 text-sm">
        <button onClick={() => setView('types')} className={`rounded-md px-3 py-1.5 font-medium ${view === 'types' ? 'bg-brand-50 text-brand-700' : 'text-slate-500'}`}>Application types</button>
        <button onClick={() => setView('submissions')} className={`rounded-md px-3 py-1.5 font-medium ${view === 'submissions' ? 'bg-brand-50 text-brand-700' : 'text-slate-500'}`}>Submissions</button>
      </div>
      {view === 'types' ? <TypesPanel /> : <SubmissionsPanel />}
    </div>
  );
}

function TypesPanel() {
  const [types, setTypes] = useState<ApplicationType[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<ApplicationType | 'new' | null>(null);

  const load = () => applicationTypesApi.list().then(setTypes).catch((e) => setError(normaliseError(e).message));
  useEffect(() => { load(); }, []);

  const toggle = async (t: ApplicationType) => {
    await applicationTypesApi.update(t.id, { enabled: !t.enabled });
    load();
  };
  const del = async (t: ApplicationType) => {
    if (!confirm(`Delete "${t.name}"? Existing submissions are kept.`)) return;
    await applicationTypesApi.remove(t.id);
    load();
  };

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!types) return <FullPageLoader label="Loading application types…" />;

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-700">Custom application types</h2>
          <p className="text-xs text-slate-500">Define new services operators can submit. Set the fields, required documents and the wallet charge.</p>
        </div>
        <Button onClick={() => setEditing('new')}><Plus className="h-4 w-4" /> New type</Button>
      </div>

      {types.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">No custom application types yet. Click “New type” to create one.</p>
      ) : (
        <div className="space-y-2">
          {types.map((t) => (
            <div key={t.id} className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-slate-800">{t.name}</span>
                  {t.category && <Badge tone="sky">{t.category}</Badge>}
                  {!t.enabled && <Badge tone="slate">Disabled</Badge>}
                </div>
                <div className="text-xs text-slate-500">
                  {t.fields.length} field{t.fields.length === 1 ? '' : 's'}
                  {t.requiredDocuments.length > 0 && ` · ${t.requiredDocuments.length} doc${t.requiredDocuments.length === 1 ? '' : 's'}`}
                  {t.chargePaise > 0 ? ` · ₹${t.chargePaise / 100}` : ' · Free'}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <label className="flex items-center gap-1 text-xs text-slate-500">
                  <input type="checkbox" checked={t.enabled} onChange={() => toggle(t)} className="h-4 w-4" /> Enabled
                </label>
                <button onClick={() => setEditing(t)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"><Pencil className="h-3 w-3" /> Edit</button>
                <button onClick={() => del(t)} className="inline-flex items-center gap-1 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"><Trash2 className="h-3 w-3" /> Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && <TypeBuilderModal target={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
    </Card>
  );
}

interface DraftField { label: string; type: FieldType; required: boolean; optionsText: string }

function TypeBuilderModal({ target, onClose, onSaved }: { target: ApplicationType | 'new'; onClose: () => void; onSaved: () => void }) {
  const existing = target === 'new' ? null : target;
  const [name, setName] = useState(existing?.name ?? '');
  const [category, setCategory] = useState(existing?.category ?? '');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [charge, setCharge] = useState(existing ? String(existing.chargePaise / 100) : '0');
  const [enabled, setEnabled] = useState(existing?.enabled ?? true);
  const [reqDocsText, setReqDocsText] = useState((existing?.requiredDocuments ?? []).join(', '));
  const [fields, setFields] = useState<DraftField[]>(
    existing?.fields.map((f) => ({ label: f.label, type: f.type, required: f.required, optionsText: (f.options ?? []).join(', ') })) ?? [
      { label: '', type: 'text', required: true, optionsText: '' },
    ],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const addField = () => setFields((p) => [...p, { label: '', type: 'text', required: false, optionsText: '' }]);
  const removeField = (i: number) => setFields((p) => p.filter((_, idx) => idx !== i));
  const updateField = (i: number, patch: Partial<DraftField>) => setFields((p) => p.map((f, idx) => (idx === i ? { ...f, ...patch } : f)));

  const save = async () => {
    setError(null);
    const cleanFields = fields.filter((f) => f.label.trim());
    if (!name.trim()) { setError('Give the application a name.'); return; }
    if (cleanFields.length === 0) { setError('Add at least one field with a label.'); return; }
    const payload: TypeInput = {
      name: name.trim(),
      category: category.trim() || undefined,
      description: description.trim() || undefined,
      chargeRupees: Math.max(0, Number(charge) || 0),
      enabled,
      requiredDocuments: reqDocsText.split(',').map((s) => s.trim()).filter(Boolean),
      fields: cleanFields.map((f) => ({
        label: f.label.trim(),
        type: f.type,
        required: f.required,
        options: f.type === 'select' ? f.optionsText.split(',').map((s) => s.trim()).filter(Boolean) : undefined,
      })),
    };
    setSaving(true);
    try {
      if (existing) await applicationTypesApi.update(existing.id, payload);
      else await applicationTypesApi.create(payload);
      onSaved();
    } catch (e) {
      setError(normaliseError(e).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open onClose={onClose} title={existing ? `Edit ${existing.name}` : 'New application type'} widthClass="max-w-2xl">
      <div className="space-y-4">
        {error && <Alert tone="error">{error}</Alert>}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Name<span className="text-red-500"> *</span></label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Water Pump Subsidy" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Charge (₹)</label>
            <Input type="number" min={0} value={charge} onChange={(e) => setCharge(e.target.value)} />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Section / category</label>
          <Input
            list="service-hub-suggestions"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            placeholder="Choose or type a section, e.g. PAN Card Services"
          />
          <datalist id="service-hub-suggestions">
            <option value="Financial Services" />
            <option value="RTO Services" />
            <option value="PAN Card Services" />
          </datalist>
          <p className="mt-1 text-xs text-slate-500">
            Pick a section to make this a <span className="font-semibold text-slate-600">sub-service</span> of that section (e.g. a PAN service under
            {' '}<span className="font-semibold text-slate-600">PAN Card Services</span>). Type a new name to create a new section.
            Leave blank for a standalone service.
          </p>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
          <TextArea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Shown to operators under the title (optional)" />
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <label className="text-sm font-bold text-slate-700">Fields</label>
            <Button type="button" variant="ghost" onClick={addField}><Plus className="h-4 w-4" /> Add field</Button>
          </div>
          <div className="space-y-2">
            {fields.map((f, i) => (
              <div key={i} className="rounded-lg border border-slate-200 p-3">
                <div className="flex items-start gap-2">
                  <GripVertical className="mt-2 h-4 w-4 shrink-0 text-slate-300" />
                  <div className="grid flex-1 gap-2 sm:grid-cols-[1fr_140px_auto]">
                    <Input value={f.label} onChange={(e) => updateField(i, { label: e.target.value })} placeholder="Field label" />
                    <Select value={f.type} onChange={(e) => updateField(i, { type: e.target.value as FieldType })}>
                      {FIELD_TYPE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </Select>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 text-xs text-slate-500 whitespace-nowrap">
                        <input type="checkbox" checked={f.required} onChange={(e) => updateField(i, { required: e.target.checked })} className="h-4 w-4" /> Required
                      </label>
                      <button type="button" onClick={() => removeField(i)} className="rounded p-1 text-red-500 hover:bg-red-50"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
                {f.type === 'select' && (
                  <Input className="mt-2" value={f.optionsText} onChange={(e) => updateField(i, { optionsText: e.target.value })} placeholder="Dropdown options, comma-separated (e.g. Yes, No, Maybe)" />
                )}
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">Required documents</label>
          <Input value={reqDocsText} onChange={(e) => setReqDocsText(e.target.value)} placeholder="Comma-separated, e.g. Aadhaar, PAN, Photo" />
          <p className="mt-1 text-xs text-slate-400">Operators must attach one file per document listed here.</p>
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4" /> Enabled (operators can submit this)
        </label>
      </div>

      <div className="mt-6 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="button" onClick={save} loading={saving}>{existing ? 'Save changes' : 'Create type'}</Button>
      </div>
    </Modal>
  );
}

function customerOf(values: Record<string, unknown> | undefined): string {
  if (!values) return '—';
  const entries = Object.entries(values).filter(([, v]) => v != null && String(v).trim() !== '');
  const name = entries.find(([k]) => /name|applicant|customer|farmer|holder|beneficiary|owner/i.test(k));
  const mobile = entries.find(([k]) => /mobile|phone|contact/i.test(k));
  const parts = [name && String(name[1]), mobile && String(mobile[1])].filter(Boolean) as string[];
  if (parts.length) return parts.join(' · ');
  const firstStr = entries.find(([, v]) => typeof v === 'string');
  return firstStr ? String(firstStr[1]) : '—';
}

export function SubmissionsPanel({ initialSection = '', lockSection = false, initialTypeSlug = '', lockType = false }: { initialSection?: string; lockSection?: boolean; initialTypeSlug?: string; lockType?: boolean } = {}) {
  const [items, setItems] = useState<Submission[] | null>(null);
  const [types, setTypes] = useState<ApplicationType[]>([]);
  const [section, setSection] = useState(initialSection); // '' = all sections; otherwise a category slug
  const [typeSlug, setTypeSlug] = useState(initialTypeSlug);
  const [query, setQuery] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);

  const load = () => submissionsApi.list({ limit: 100, typeSlug: typeSlug || undefined }).then((r) => setItems(r.items)).catch((e) => setError(normaliseError(e).message));
  useEffect(() => { applicationTypesApi.list().then(setTypes).catch(() => setTypes([])); }, []);
  useEffect(() => { setItems(null); load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [typeSlug]);

  // Map each service slug → its section slug, so submissions can be grouped by section.
  const slugToSection = new Map(types.filter((t) => t.category).map((t) => [t.slug, categorySlug(t.category!)]));
  // Sections to show as tabs: the three fixed ones + any extra categories the admin created.
  const extraSections = Array.from(new Set(types.map((t) => (t.category ? categorySlug(t.category) : '')).filter(Boolean)))
    .filter((slug) => !FIXED_HUBS.some((h) => h.slug === slug))
    .map((slug) => ({ slug, name: types.find((t) => t.category && categorySlug(t.category) === slug)!.category! }));
  const sections = [...FIXED_HUBS, ...extraSections];

  // Services shown in the dropdown — limited to the chosen section.
  const servicesForDropdown = section ? types.filter((t) => t.category && categorySlug(t.category) === section) : types;

  const filtered = (items ?? []).filter((s) => {
    // When the page is locked to one sub-service, only ever show that sub-service's applications.
    if (lockType && typeSlug && s.typeSlug !== typeSlug) return false;
    if (section && slugToSection.get(s.typeSlug) !== section) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return s.typeName.toLowerCase().includes(q) || customerOf(s.values).toLowerCase().includes(q) || s.status.toLowerCase().includes(q);
  });

  if (error) return <Alert tone="error">{error}</Alert>;

  const pill = (active: boolean) =>
    `rounded-full px-3.5 py-1.5 text-sm font-medium transition ${active ? 'bg-gradient-to-r from-brand-500 to-brand-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`;

  return (
    <Card>
      {/* Section tabs — review applications by service section (hidden when the page is already scoped) */}
      {!lockSection && !lockType && (
        <div className="mb-4 flex flex-wrap gap-2">
          <button onClick={() => { setSection(''); setTypeSlug(''); }} className={pill(section === '')}>All applications</button>
          {sections.map((sec) => (
            <button key={sec.slug} onClick={() => { setSection(sec.slug); setTypeSlug(''); }} className={pill(section === sec.slug)}>
              {sec.name}
              <span className="ml-1.5 rounded-full bg-black/10 px-1.5 text-[11px]">{(items ?? []).filter((s) => slugToSection.get(s.typeSlug) === sec.slug).length}</span>
            </button>
          ))}
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-slate-700">{section ? sections.find((s) => s.slug === section)?.name : 'All'} applications</h2>
        <div className="flex flex-wrap items-center gap-2">
          {!lockType && (
            <select
              value={typeSlug}
              onChange={(e) => setTypeSlug(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-300"
            >
              <option value="">{section ? 'All services in section' : 'All services'}</option>
              {servicesForDropdown.map((t) => <option key={t.id} value={t.slug}>{t.name}</option>)}
            </select>
          )}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search customer / status" className="w-56 rounded-lg border border-slate-200 py-2 pl-8 pr-3 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-300" />
          </div>
        </div>
      </div>

      {!items ? (
        <p className="py-6 text-center text-sm text-slate-500">Loading submissions…</p>
      ) : filtered.length === 0 ? (
        <p className="py-6 text-center text-sm text-slate-500">{typeSlug || query ? 'No matching applications.' : 'No submissions yet.'}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs uppercase text-slate-400">
                <th className="px-3 py-2">Service</th><th className="px-3 py-2">Customer</th><th className="px-3 py-2">Status</th><th className="px-3 py-2">Submitted</th><th className="px-3 py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => (
                <tr key={s.id} className="border-b border-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-700">{s.typeName}</td>
                  <td className="px-3 py-2 text-slate-600">{customerOf(s.values)}</td>
                  <td className="px-3 py-2">
                    <StatusBadge status={s.status as ApplicationStatus} />
                    {s.refunded && <span className="ml-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Refunded</span>}
                  </td>
                  <td className="px-3 py-2 text-slate-500">{new Date(s.createdAt).toLocaleString()}</td>
                  <td className="px-3 py-2 text-right">
                    <button onClick={() => setViewId(s.id)} className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"><Eye className="h-3 w-3" /> View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {viewId && <SubmissionDetailModal id={viewId} onClose={() => setViewId(null)} onChanged={load} />}
    </Card>
  );
}

function SubmissionDetailModal({ id, onClose, onChanged }: { id: string; onClose: () => void; onChanged: () => void }) {
  const [sub, setSub] = useState<Submission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  // Certificate the admin attaches to this application.
  const [cert, setCert] = useState<{ fileName: string; mimeType: string; data: string } | null>(null);

  useEffect(() => {
    submissionsApi.get(id).then((s) => { setSub(s); setStatus(s.status); setRemarks(s.remarks ?? ''); }).catch((e) => setError(normaliseError(e).message));
  }, [id]);

  const onPickCert = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setError('Certificate file is too large (max 8 MB).'); return; }
    const reader = new FileReader();
    reader.onload = () => setCert({ fileName: file.name, mimeType: file.type || 'application/octet-stream', data: String(reader.result) });
    reader.readAsDataURL(file);
  };

  const saveStatus = async () => {
    setSaving(true);
    try { await submissionsApi.updateStatus(id, status, remarks, cert ?? undefined); onChanged(); onClose(); }
    catch (e) { setError(normaliseError(e).message); }
    finally { setSaving(false); }
  };

  // Upload the chosen certificate immediately, keeping the current status.
  const uploadCertNow = async () => {
    if (!cert) return;
    setUploadingCert(true);
    setError(null);
    try {
      await submissionsApi.updateStatus(id, status, remarks, cert);
      const fresh = await submissionsApi.get(id);
      setSub(fresh);
      setCert(null);
      onChanged();
    } catch (e) { setError(normaliseError(e).message); }
    finally { setUploadingCert(false); }
  };

  return (
    <Modal open onClose={onClose} title={sub ? sub.typeName : 'Application'} widthClass="max-w-2xl">
      {error && <Alert tone="error">{error}</Alert>}
      {!sub ? <p className="py-6 text-center text-sm text-slate-500">Loading…</p> : (
        <div className="space-y-5">
          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {Object.entries(sub.values).map(([k, v]) => (
              <div key={k} className="flex flex-col border-b border-slate-100 py-1">
                <span className="text-xs font-medium uppercase text-slate-400">{k}</span>
                <span className="text-sm text-slate-700">{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}</span>
              </div>
            ))}
          </div>

          <div>
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4" /> Documents ({sub.documents.length})</p>
            {sub.documents.length === 0 ? <p className="text-sm text-slate-500">No documents attached.</p> : (
              <div className="grid gap-3 sm:grid-cols-2">
                {sub.documents.map((d, i) => {
                  const isImage = d.mimeType?.startsWith('image/');
                  return (
                    <div key={i} className="rounded-lg border border-slate-200 p-3">
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium text-slate-700" title={d.fileName}>{d.label ?? d.fileName}</span>
                      </div>
                      {isImage ? (
                        <a href={d.data} target="_blank" rel="noreferrer"><img src={d.data} alt={d.fileName} className="h-32 w-full rounded-md bg-slate-50 object-contain" /></a>
                      ) : (
                        <div className="flex h-32 items-center justify-center rounded-md bg-slate-50 text-slate-400"><FileText className="h-8 w-8" /></div>
                      )}
                      <a href={d.data} download={d.fileName} className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"><Download className="h-3 w-3" /> Open / download</a>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Certificate / result file the admin issues for this application */}
          <div className="rounded-lg border border-slate-200 p-4">
            <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4" /> Certificate</p>
            {sub.certificate?.fileName && (
              <a
                href={sub.certificate.data}
                download={sub.certificate.fileName}
                className="mb-3 inline-flex items-center gap-1 rounded-md bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100"
              >
                <Download className="h-3.5 w-3.5" /> Current: {sub.certificate.fileName}
              </a>
            )}
            <label className="block text-sm text-slate-600">
              {sub.certificate?.fileName ? 'Replace certificate' : 'Upload certificate'}
              <span className="ml-1 text-xs text-slate-400">(PDF, JPG or PNG · max 8 MB)</span>
              <input
                type="file"
                accept=".pdf,image/png,image/jpeg"
                onChange={onPickCert}
                className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-brand-700"
              />
            </label>
            {cert && (
              <div className="mt-2 flex items-center gap-2">
                <Button type="button" onClick={uploadCertNow} loading={uploadingCert} className="bg-emerald-600 hover:bg-emerald-700">
                  <Upload className="h-4 w-4" /> Upload certificate
                </Button>
                <span className="text-xs text-emerald-600">Ready: {cert.fileName}</span>
              </div>
            )}
            <p className="mt-2 text-xs text-slate-400">Uploads immediately and the operator can download it. (It also saves if you use the Save button below.)</p>
          </div>

          <div className="rounded-lg border border-slate-200 p-4">
            <p className="mb-2 text-sm font-bold text-slate-700">Update status</p>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Remarks (optional)" className="flex-1" />
              <Button type="button" onClick={saveStatus} loading={saving}>Save</Button>
            </div>
            <p className="mt-2 text-xs text-slate-400">Saving applies the status, remarks and any certificate you attached above.</p>
            {sub.refunded ? (
              <p className="mt-2 text-xs font-medium text-emerald-600">Fee of ₹{((sub.chargedPaise ?? 0) / 100).toFixed(2)} was refunded to the operator's wallet.</p>
            ) : (sub.chargedPaise ?? 0) > 0 ? (
              <p className="mt-2 text-xs text-amber-600">Setting status to “rejected” or “cancelled” automatically refunds ₹{((sub.chargedPaise ?? 0) / 100).toFixed(2)} to the operator's wallet.</p>
            ) : null}
          </div>
        </div>
      )}
    </Modal>
  );
}
