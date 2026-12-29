import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText, Download, Upload } from 'lucide-react';
import { submissionsApi, Submission } from '../../services/applicationTypes.service';
import { normaliseError } from '../../lib/api';
import { ApplicationStatus } from '../../types';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { StatusBadge } from '../../components/common/StatusBadge';
import { FullPageLoader } from '../../components/common/Spinner';
import { STATUSES } from './ApplicationTypesTab';

/** Full-page admin view of one application — review, approve/reject, issue the certificate. */
export function AdminApplicationDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const [sub, setSub] = useState<Submission | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingCert, setUploadingCert] = useState(false);
  const [cert, setCert] = useState<{ fileName: string; mimeType: string; data: string } | null>(null);

  useEffect(() => {
    submissionsApi.get(id)
      .then((s) => { setSub(s); setStatus(s.status); setRemarks(s.remarks ?? ''); })
      .catch((e) => setError(normaliseError(e).message));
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
    setError(null);
    try { await submissionsApi.updateStatus(id, status, remarks, cert ?? undefined); navigate(-1); }
    catch (e) { setError(normaliseError(e).message); }
    finally { setSaving(false); }
  };

  const uploadCertNow = async () => {
    if (!cert) return;
    setUploadingCert(true);
    setError(null);
    try {
      await submissionsApi.updateStatus(id, status, remarks, cert);
      const fresh = await submissionsApi.get(id);
      setSub(fresh);
      setCert(null);
    } catch (e) { setError(normaliseError(e).message); }
    finally { setUploadingCert(false); }
  };

  if (error && !sub) return (
    <div>
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-700"><ArrowLeft className="h-4 w-4" /> Back</button>
      <Alert tone="error">{error}</Alert>
    </div>
  );
  if (!sub) return <FullPageLoader label="Loading application…" />;

  return (
    <div className="mx-auto max-w-3xl">
      <button onClick={() => navigate(-1)} className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> Back to applications
      </button>

      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30">
          <FileText className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{sub.typeName}</h1>
          <p className="text-sm text-slate-500">Review this application, approve or reject it, and issue the certificate.</p>
        </div>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="space-y-5">
        {/* Summary: status, who applied, when, fee */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-white/60 bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
          <StatusBadge status={sub.status as ApplicationStatus} />
          {sub.operatorName && (
            <span className="text-sm text-slate-600">
              <span className="text-slate-400">Applied by</span> <span className="font-medium text-slate-700">{sub.operatorName}</span>
              {sub.operatorPhone ? ` · ${sub.operatorPhone}` : ''}
            </span>
          )}
          <span className="text-sm text-slate-500"><span className="text-slate-400">Submitted</span> {new Date(sub.createdAt).toLocaleString()}</span>
          {(sub.chargedPaise ?? 0) > 0 && (
            <span className="text-sm text-slate-500"><span className="text-slate-400">Fee</span> ₹{((sub.chargedPaise ?? 0) / 100).toFixed(2)}</span>
          )}
          {sub.certificate?.fileName && <Badge tone="green">Certificate attached</Badge>}
          {sub.refunded && <Badge tone="green">Fee refunded</Badge>}
        </div>

        {/* Submitted details */}
        <div className="rounded-xl border border-white/60 bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
          <p className="mb-3 text-sm font-bold text-slate-700">Applicant details</p>
          <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {Object.entries(sub.values).map(([k, v]) => (
              <div key={k} className="flex flex-col border-b border-slate-100 py-1">
                <span className="text-xs font-medium uppercase text-slate-400">{k}</span>
                <span className="text-sm text-slate-700">{typeof v === 'boolean' ? (v ? 'Yes' : 'No') : String(v)}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Documents */}
        <div className="rounded-xl border border-white/60 bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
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

        {/* Certificate */}
        <div className="rounded-xl border border-white/60 bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
          <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4" /> Certificate</p>
          {sub.certificate?.fileName && (
            <a href={sub.certificate.data} download={sub.certificate.fileName} className="mb-3 inline-flex items-center gap-1 rounded-md bg-brand-50 px-3 py-1.5 text-xs font-medium text-brand-700 hover:bg-brand-100">
              <Download className="h-3.5 w-3.5" /> Current: {sub.certificate.fileName}
            </a>
          )}
          <label className="block text-sm text-slate-600">
            {sub.certificate?.fileName ? 'Replace certificate' : 'Upload certificate'}
            <span className="ml-1 text-xs text-slate-400">(PDF, JPG or PNG · max 8 MB)</span>
            <input type="file" accept=".pdf,image/png,image/jpeg" onChange={onPickCert} className="mt-1 block w-full text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-brand-600 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-white hover:file:bg-brand-700" />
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

        {/* Update status */}
        <div className="rounded-xl border border-white/60 bg-white/70 p-4 shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
          <p className="mb-2 text-sm font-bold text-slate-700">Update status</p>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={status} onChange={(e) => setStatus(e.target.value)} className="sm:w-48">
              {!STATUSES.some((s) => s.value === status) && status && (
                <option value={status}>{status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</option>
              )}
              {STATUSES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </Select>
            <Input value={remarks} onChange={(e) => setRemarks(e.target.value)} placeholder="Remarks (optional)" className="flex-1" />
            <Button type="button" onClick={saveStatus} loading={saving}>Save</Button>
          </div>
          <p className="mt-2 text-xs text-slate-400">Saving applies the status, remarks and any certificate you attached above, then returns to the list.</p>
          {(() => {
            const charged = sub.chargedPaise ?? 0;
            const fee = Math.min(Math.max(0, sub.rejectionFeePaise ?? 0), charged);
            const refundable = charged - fee;
            if (sub.refunded) {
              return <p className="mt-2 text-xs font-medium text-emerald-600">₹{(refundable / 100).toFixed(2)} was refunded to the operator's wallet{fee > 0 ? ` (₹${(fee / 100).toFixed(2)} fee retained)` : ''}.</p>;
            }
            if (charged > 0) {
              return fee > 0
                ? <p className="mt-2 text-xs text-amber-600">Setting status to “rejected” or “cancelled” refunds ₹{(refundable / 100).toFixed(2)} to the operator's wallet and keeps the ₹{(fee / 100).toFixed(2)} non-refundable fee set for this service.</p>
                : <p className="mt-2 text-xs text-amber-600">Setting status to “rejected” or “cancelled” automatically refunds ₹{(charged / 100).toFixed(2)} to the operator's wallet.</p>;
            }
            return null;
          })()}
        </div>
      </div>
    </div>
  );
}
