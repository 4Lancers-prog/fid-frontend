import { useEffect, useMemo, useState } from 'react';
import { FileText, Download, Award, Inbox, Search, User } from 'lucide-react';
import { submissionsApi, Submission } from '../../services/applicationTypes.service';
import { normaliseError } from '../../lib/api';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { FullPageLoader, Spinner } from '../../components/common/Spinner';

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'sky';
function statusTone(status: string): Tone {
  const s = status.toLowerCase();
  if (s.includes('reject') || s.includes('cancel')) return 'red';
  if (s.includes('approve') || s.includes('complete') || s.includes('issued') || s.includes('done')) return 'green';
  if (s.includes('progress') || s.includes('review') || s.includes('process')) return 'sky';
  if (s.includes('pending') || s.includes('await')) return 'amber';
  return 'slate';
}
const prettyStatus = (s: string) => s.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const PAGE_SIZE = 50;

/** Work out who an application is for, from its submitted values (operators apply on behalf of customers). */
function customerLabel(values: Record<string, unknown> | undefined): string | null {
  if (!values) return null;
  const entries = Object.entries(values).filter(([, v]) => v != null && String(v).trim() !== '');
  const name = entries.find(([k]) => /name|applicant|customer|farmer|holder|beneficiary|owner/i.test(k));
  const mobile = entries.find(([k]) => /mobile|phone|contact/i.test(k));
  const parts = [name && String(name[1]), mobile && String(mobile[1])].filter(Boolean) as string[];
  if (parts.length) return parts.join(' · ');
  const firstStr = entries.find(([, v]) => typeof v === 'string');
  return firstStr ? String(firstStr[1]) : null;
}

export function MyApplicationsPage() {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  // The list payload omits the certificate file data (kept light), so fetch the full record then download.
  const downloadCert = async (s: Submission) => {
    setBusyId(s.id);
    setError(null);
    try {
      const full = await submissionsApi.get(s.id);
      const cert = full.certificate;
      if (cert?.data) {
        const a = document.createElement('a');
        a.href = cert.data;
        a.download = cert.fileName || 'certificate';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    } catch (e) {
      setError(normaliseError(e).message);
    } finally {
      setBusyId(null);
    }
  };

  useEffect(() => {
    setLoading(true);
    submissionsApi
      .list({ page, limit: PAGE_SIZE })
      .then((r) => { setRows(r.items); setTotal(r.total); })
      .catch((e) => setError(normaliseError(e).message))
      .finally(() => setLoading(false));
  }, [page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((s) => {
      const cust = customerLabel(s.values) ?? '';
      return s.typeName.toLowerCase().includes(q) || cust.toLowerCase().includes(q) || s.status.toLowerCase().includes(q);
    });
  }, [rows, query]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!rows) return <FullPageLoader label="Loading your applications…" />;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Applications</h1>
          <p className="text-sm text-slate-500">Applications you've submitted for your customers — track status and download certificates.</p>
        </div>
        {rows.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by customer, service or status"
              className="w-full rounded-xl border border-white/60 bg-white/70 py-2.5 pl-9 pr-3 text-sm text-slate-700 shadow-sm ring-1 ring-black/5 backdrop-blur-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand-300"
            />
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-10 text-center shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <Inbox className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">You haven't submitted any applications yet</p>
          <p className="mt-1 text-xs text-slate-400">Apply for a service from the Services page and it will appear here.</p>
        </div>
      ) : (
        <>
        <div className="space-y-3">
          {filtered.map((s) => {
            const customer = customerLabel(s.values);
            return (
              <div
                key={s.id}
                className="flex items-center gap-4 rounded-2xl border border-white/60 bg-white/70 p-4 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl"
              >
                <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
                  <FileText className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  {customer && (
                    <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                      <User className="h-3.5 w-3.5 text-slate-400" /> {customer}
                    </p>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <span className={customer ? 'text-sm text-slate-500' : 'font-semibold text-slate-900'}>{s.typeName}</span>
                    <Badge tone={statusTone(s.status)}>{prettyStatus(s.status)}</Badge>
                    {s.certificate?.fileName && <Badge tone="green">Certificate ready</Badge>}
                    {s.refunded && <Badge tone="green">Fee refunded</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-slate-400">Submitted {new Date(s.createdAt).toLocaleDateString()}</p>
                </div>
                <div className="flex flex-shrink-0 items-center gap-2">
                  {s.certificate?.fileName && (
                    <Button onClick={() => downloadCert(s)} loading={busyId === s.id} className="bg-emerald-600 hover:bg-emerald-700">
                      <Download className="h-4 w-4" /> Certificate
                    </Button>
                  )}
                  <Button variant="secondary" onClick={() => setOpenId(s.id)}>View</Button>
                </div>
              </div>
            );
          })}
          {filtered.length === 0 && (
            <p className="rounded-2xl border border-white/60 bg-white/65 p-8 text-center text-sm text-slate-500 ring-1 ring-black/5 backdrop-blur-xl">
              No applications match "{query}".
            </p>
          )}
        </div>

        {total > PAGE_SIZE && (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-500">
              Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="secondary" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>Previous</Button>
              <span className="text-sm font-medium text-slate-600">Page {page} of {totalPages}</span>
              <Button variant="secondary" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next</Button>
            </div>
          </div>
        )}
        </>
      )}

      {openId && <DetailModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}

function DetailModal({ id, onClose }: { id: string; onClose: () => void }) {
  const [sub, setSub] = useState<Submission | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    submissionsApi.get(id).then(setSub).catch((e) => setError(normaliseError(e).message));
  }, [id]);

  return (
    <Modal open onClose={onClose} title={sub ? sub.typeName : 'Application'}>
      {error && <Alert tone="error">{error}</Alert>}
      {!sub ? (
        <div className="flex justify-center py-8"><Spinner /></div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <Badge tone={statusTone(sub.status)}>{prettyStatus(sub.status)}</Badge>
            <span className="text-xs text-slate-400">Submitted {new Date(sub.createdAt).toLocaleString()}</span>
          </div>

          {sub.refunded && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-sm font-medium text-emerald-800">
              This application was rejected and the fee{sub.chargedPaise ? ` of ₹${(sub.chargedPaise / 100).toFixed(2)}` : ''} was refunded to your wallet.
            </div>
          )}

          {/* Certificate — the main thing operators come here for */}
          {sub.certificate?.fileName ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-emerald-800"><Award className="h-4 w-4" /> Your certificate is ready</p>
              <a
                href={sub.certificate.data}
                download={sub.certificate.fileName}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white shadow-md shadow-emerald-500/30 hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" /> Download certificate
              </a>
              <p className="mt-2 text-xs text-emerald-700/80">{sub.certificate.fileName}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
              No certificate has been issued yet. You'll be notified when it's ready to download here.
            </div>
          )}

          {/* Submitted details */}
          {Object.keys(sub.values || {}).length > 0 && (
            <div>
              <p className="mb-2 text-sm font-bold text-slate-700">Submitted details</p>
              <div className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                {Object.entries(sub.values).map(([k, v]) => (
                  <div key={k} className="flex flex-col border-b border-slate-100 py-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{k}</span>
                    <span className="text-sm text-slate-700">{String(v)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Documents the operator uploaded */}
          {sub.documents?.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-slate-700"><FileText className="h-4 w-4" /> Documents you uploaded</p>
              <div className="flex flex-wrap gap-2">
                {sub.documents.map((d, i) => (
                  <a
                    key={i}
                    href={d.data}
                    download={d.fileName}
                    className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" /> {d.label || d.fileName}
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* Admin remarks */}
          {sub.remarks && (
            <div className="rounded-xl border border-slate-200 bg-white p-3">
              <p className="text-xs font-semibold text-slate-500">Remarks</p>
              <p className="text-sm text-slate-700">{sub.remarks}</p>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}
