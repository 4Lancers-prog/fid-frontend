import { useEffect, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { CheckCircle2, FileText, ArrowLeft } from 'lucide-react';
import { applicationTypesApi, ApplicationType, FieldDef, submissionsApi, Submission } from '../../services/applicationTypes.service';
import { fileToDataUrl } from '../../services/payments.service';
import { normaliseError } from '../../lib/api';
import { refreshWallet } from '../../lib/walletBus';
import { validateDocFile } from '../../services/documents.service';
import { RequiredUploadBox } from '../../components/applications/ApplicationModule';
import { useAuthStore } from '../../store/authStore';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { TextArea } from '../../components/common/TextArea';
import { Select } from '../../components/common/Select';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { FullPageLoader } from '../../components/common/Spinner';

export function DynamicApplicationPage() {
  const { id = '' } = useParams();
  const [type, setType] = useState<ApplicationType | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [values, setValues] = useState<Record<string, unknown>>({});
  // Picked files keep the File too, so the upload box can show a preview, name and size.
  type Picked = { file: File; fileName: string; data: string; dataUrl: string };
  const [fieldFiles, setFieldFiles] = useState<Record<string, Picked>>({});
  const [reqDocs, setReqDocs] = useState<Record<string, Picked>>({});
  const [fileErrors, setFileErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [history, setHistory] = useState<Submission[]>([]);

  useEffect(() => {
    applicationTypesApi.get(id).then(setType).catch((e) => setLoadError(normaliseError(e).message));
  }, [id]);

  // The operator's own past applications for THIS service (scoped server-side).
  useEffect(() => {
    if (!type) return;
    submissionsApi.list({ typeSlug: type.slug, limit: 50 }).then((r) => setHistory(r.items)).catch(() => setHistory([]));
  }, [type, done]);

  const isPrivileged = useAuthStore((s) => s.hasRole('admin', 'super_admin')); // admins are never charged
  const chargeRupees = useMemo(() => (type ? type.chargePaise / 100 : 0), [type]);

  const setVal = (key: string, v: unknown) => setValues((p) => ({ ...p, [key]: v }));

  // Validate (JPG/PNG/PDF, max 8 MB) and read a picked file. `errKey` identifies the box.
  const readPicked = async (errKey: string, file: File): Promise<Picked | null> => {
    const err = validateDocFile(file);
    if (err) { setFileErrors((p) => ({ ...p, [errKey]: err })); return null; }
    try {
      const data = await fileToDataUrl(file);
      setFileErrors((p) => { const n = { ...p }; delete n[errKey]; return n; });
      return { file, fileName: file.name, data, dataUrl: data };
    } catch (e) {
      setFileErrors((p) => ({ ...p, [errKey]: normaliseError(e).message }));
      return null;
    }
  };

  const onFieldFile = async (f: FieldDef, file: File) => {
    const picked = await readPicked(`f:${f.key}`, file);
    if (!picked) return;
    setFieldFiles((p) => ({ ...p, [f.key]: picked }));
    setVal(f.key, file.name);
  };
  const removeFieldFile = (f: FieldDef) => {
    setFieldFiles((p) => { const n = { ...p }; delete n[f.key]; return n; });
    setVal(f.key, undefined);
  };

  const onReqDoc = async (label: string, file: File) => {
    const picked = await readPicked(`d:${label}`, file);
    if (picked) setReqDocs((p) => ({ ...p, [label]: picked }));
  };
  const removeReqDoc = (label: string) => setReqDocs((p) => { const n = { ...p }; delete n[label]; return n; });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!type) return;
    setError(null);
    // Check required uploads before sending (the backend checks too).
    const missing: Record<string, string> = {};
    type.fields.filter((f) => f.type === 'file' && f.required && !fieldFiles[f.key])
      .forEach((f) => { missing[`f:${f.key}`] = `Please upload ${f.label}.`; });
    type.requiredDocuments.filter((label) => !reqDocs[label])
      .forEach((label) => { missing[`d:${label}`] = `Please upload ${label}.`; });
    if (Object.keys(missing).length) {
      setFileErrors((p) => ({ ...p, ...missing }));
      setError(`Please upload: ${Object.values(missing).map((m) => m.replace(/^Please upload |\.$/g, '')).join(', ')}.`);
      return;
    }
    setSaving(true);
    try {
      const documents = [
        ...Object.entries(fieldFiles).map(([fieldKey, d]) => ({ fieldKey, fileName: d.fileName, data: d.data })),
        ...Object.entries(reqDocs).map(([label, d]) => ({ label, fileName: d.fileName, data: d.data })),
      ];
      await applicationTypesApi.submit(type.id, { values, documents });
      refreshWallet(); // fee was debited — update the header balance immediately
      setDone(true);
    } catch (err) {
      setError(normaliseError(err).message);
    } finally {
      setSaving(false);
    }
  };

  if (loadError) return <div className="p-6"><Alert tone="error">{loadError}</Alert></div>;
  if (!type) return <FullPageLoader label="Loading application…" />;

  if (done) {
    return (
      <div className="relative mx-auto max-w-lg p-6">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute -left-10 top-6 h-64 w-64 rounded-full bg-emerald-300/30 blur-3xl" />
          <div className="absolute right-0 top-32 h-64 w-64 rounded-full bg-brand-300/30 blur-3xl" />
        </div>
        <div className="rounded-3xl border border-white/60 bg-white/70 p-8 shadow-xl shadow-slate-900/10 ring-1 ring-black/5 backdrop-blur-xl">
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-lg shadow-emerald-500/40">
              <CheckCircle2 className="h-8 w-8" />
            </span>
            <h2 className="text-xl font-bold text-slate-900">{type.name} submitted</h2>
            <p className="text-sm text-slate-600">
              Your application has been submitted and is awaiting review.
              {chargeRupees > 0 && !isPrivileged && ` ₹${chargeRupees} was deducted from your wallet.`}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Link to="/my-applications"><Button>View my applications</Button></Link>
              <Link to="/dashboard"><Button variant="ghost">Back to dashboard</Button></Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative mx-auto max-w-2xl p-6">
      {/* Decorative ambient blobs */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -left-12 top-10 h-64 w-64 rounded-full bg-brand-300/30 blur-3xl" />
        <div className="absolute -right-10 top-44 h-64 w-64 rounded-full bg-sky-300/30 blur-3xl" />
        <div className="absolute left-20 bottom-0 h-64 w-64 rounded-full bg-gold-300/20 blur-3xl" />
      </div>

      <Link to="/dashboard" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Back
      </Link>

      {/* Hero header */}
      <div className="overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-xl shadow-brand-900/30">
        <div className="flex items-start gap-4">
          <span className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
            <FileText className="h-7 w-7" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl font-bold leading-tight">{type.name}</h1>
            {type.description && <p className="mt-1 text-sm text-white/80">{type.description}</p>}
            {chargeRupees > 0 && (
              <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold text-white ring-1 ring-white/25">
                Fee: ₹{chargeRupees}
                <span className="font-normal text-white/70">{isPrivileged ? '· admins not charged' : '· from wallet on submit'}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Form card */}
      <div className="mt-4 rounded-3xl border border-white/60 bg-white/70 p-6 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}

          {type.fields.map((f) => f.type === 'file' ? (
            <RequiredUploadBox
              key={f.key}
              upload={{ category: f.key, label: f.label, optional: !f.required }}
              value={fieldFiles[f.key]}
              error={fileErrors[`f:${f.key}`]}
              onPick={(file) => onFieldFile(f, file)}
              onRemove={() => removeFieldFile(f)}
            />
          ) : (
            <FormField key={f.key} label={f.label} htmlFor={`f-${f.key}`} required={f.required}>
              {f.type === 'textarea' ? (
                <TextArea id={`f-${f.key}`} placeholder={f.placeholder} onChange={(e) => setVal(f.key, e.target.value)} />
              ) : f.type === 'select' ? (
                <Select id={`f-${f.key}`} defaultValue="" onChange={(e) => setVal(f.key, e.target.value)}>
                  <option value="" disabled>Select…</option>
                  {(f.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
                </Select>
              ) : f.type === 'boolean' ? (
                <label className="flex items-center gap-2 text-sm text-slate-600">
                  <input type="checkbox" className="h-4 w-4" onChange={(e) => setVal(f.key, e.target.checked)} /> Yes
                </label>
              ) : (
                <Input id={`f-${f.key}`} type={f.type === 'number' ? 'number' : f.type === 'date' ? 'date' : 'text'} placeholder={f.placeholder} onChange={(e) => setVal(f.key, e.target.value)} />
              )}
            </FormField>
          ))}

          {type.requiredDocuments.length > 0 && (
            <div className="rounded-2xl border border-white/60 bg-white/50 p-4 ring-1 ring-black/5">
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4 text-brand-600" /> Required documents</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {type.requiredDocuments.map((label) => (
                  <RequiredUploadBox
                    key={label}
                    upload={{ category: label, label }}
                    value={reqDocs[label]}
                    error={fileErrors[`d:${label}`]}
                    onPick={(file) => onReqDoc(label, file)}
                    onRemove={() => removeReqDoc(label)}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">JPG, PNG or PDF, up to 8 MB each. On a phone you can take a photo directly.</p>
            </div>
          )}

          <Button type="submit" className="w-full" loading={saving}>
            {chargeRupees > 0 && !isPrivileged ? `Pay ₹${chargeRupees}` : 'Submit application'}
          </Button>
        </form>
      </div>

      {/* The operator's past applications for this service */}
      {history.length > 0 && (
        <div className="mt-4 rounded-3xl border border-white/60 bg-white/70 p-6 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-700">Applications you've submitted for this service</h2>
            <Link to="/my-applications" className="text-xs font-semibold text-brand-700 hover:underline">View all →</Link>
          </div>
          <div className="space-y-2">
            {history.slice(0, 6).map((h) => {
              const vals = h.values || {};
              const nameEntry = Object.entries(vals).find(([k, v]) => /name|applicant|customer|mobile/i.test(k) && v);
              const customer = nameEntry ? String(nameEntry[1]) : '—';
              return (
                <div key={h.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-white/60 px-4 py-2.5 text-sm">
                  <div className="min-w-0">
                    <span className="font-medium text-slate-800">{customer}</span>
                    <span className="ml-2 text-xs text-slate-400">{new Date(h.createdAt).toLocaleDateString()}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold capitalize text-slate-600">{h.status.replace(/_/g, ' ')}</span>
                    {h.certificate?.fileName && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">Certificate ready</span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
