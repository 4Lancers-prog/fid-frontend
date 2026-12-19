import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, FileText, Landmark, Car, CreditCard, Layers, FolderOpen, CheckCircle2, Download, User, Inbox, type LucideIcon } from 'lucide-react';
import { applicationTypesApi, ApplicationType, submissionsApi, Submission } from '../../services/applicationTypes.service';
import { categorySlug, FIXED_HUBS } from '../../lib/category';
import { normaliseError } from '../../lib/api';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { Button } from '../../components/common/Button';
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

/** Operator's own applications for one service — shown under the selected tab on the hub. */
function AppliedForService({ typeSlug }: { typeSlug: string }) {
  const [rows, setRows] = useState<Submission[] | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRows(null);
    setError(null);
    submissionsApi
      .list({ typeSlug, limit: 50 })
      .then((r) => setRows(r.items))
      .catch((e) => setError(normaliseError(e).message));
  }, [typeSlug]);

  const downloadCert = async (s: Submission) => {
    setBusyId(s.id);
    setError(null);
    try {
      const full = await submissionsApi.get(s.id);
      if (full.certificate?.data) {
        const a = document.createElement('a');
        a.href = full.certificate.data;
        a.download = full.certificate.fileName || 'certificate';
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

  // Guard: only this service's applications (backend filters by typeSlug; this protects the view regardless).
  const mine = (rows ?? []).filter((s) => s.typeSlug === typeSlug);

  return (
    <div className="mt-6">
      <p className="mb-2 text-sm font-bold text-slate-700">
        Applications you've submitted for this service{mine.length > 0 ? ` (${mine.length})` : ''}
      </p>
      {error && <Alert tone="error">{error}</Alert>}
      {!rows ? (
        <div className="flex justify-center py-6"><Spinner /></div>
      ) : mine.length === 0 ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-6 text-center shadow-sm ring-1 ring-black/5 backdrop-blur-xl">
          <Inbox className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="text-sm text-slate-500">You haven't applied for this service yet.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {mine.map((s) => {
            const customer = customerLabel(s.values);
            return (
              <div
                key={s.id}
                className="flex items-center gap-3 rounded-2xl border border-white/60 bg-white/70 p-3.5 shadow-sm ring-1 ring-black/5 backdrop-blur-xl"
              >
                <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-sm">
                  <FileText className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                    {customer ? (<><User className="h-3.5 w-3.5 text-slate-400" /> {customer}</>) : s.typeName}
                  </p>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <Badge tone={statusTone(s.status)}>{prettyStatus(s.status)}</Badge>
                    {s.certificate?.fileName && <Badge tone="green">Certificate ready</Badge>}
                    {s.refunded && <Badge tone="green">Fee refunded</Badge>}
                    <span className="text-xs text-slate-400">{new Date(s.createdAt).toLocaleDateString()}</span>
                  </div>
                </div>
                {s.certificate?.fileName && (
                  <Button onClick={() => downloadCert(s)} loading={busyId === s.id} className="bg-emerald-600 hover:bg-emerald-700">
                    <Download className="h-4 w-4" /> Certificate
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function hubIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur')) return Landmark;
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv')) return Car;
  if (n.includes('pan') || n.includes('card') || n.includes('tax')) return CreditCard;
  return Layers;
}

interface HubTheme { grad: string; glow: string; shadow: string; ring: string }
function hubTheme(name: string): HubTheme {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur'))
    return { grad: 'from-emerald-500 to-teal-600', glow: 'from-emerald-400 to-teal-500', shadow: 'shadow-emerald-500/30', ring: 'hover:ring-emerald-200' };
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv'))
    return { grad: 'from-sky-500 to-blue-600', glow: 'from-sky-400 to-blue-500', shadow: 'shadow-sky-500/30', ring: 'hover:ring-sky-200' };
  if (n.includes('pan') || n.includes('card') || n.includes('tax'))
    return { grad: 'from-amber-500 to-orange-600', glow: 'from-amber-400 to-orange-500', shadow: 'shadow-amber-500/30', ring: 'hover:ring-amber-200' };
  return { grad: 'from-brand-500 to-brand-700', glow: 'from-brand-400 to-sky-500', shadow: 'shadow-brand-600/30', ring: 'hover:ring-brand-200' };
}

export function ServiceHubPage() {
  const { category = '' } = useParams();
  const [types, setTypes] = useState<ApplicationType[] | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applicationTypesApi
      .list()
      .then((list) => {
        setTypes(list);
        const inHub = list.filter((t) => t.enabled && t.category && categorySlug(t.category) === category);
        setSelectedId(inHub[0]?.id ?? '');
      })
      .catch((e) => setError(normaliseError(e).message));
  }, [category]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!types) return <FullPageLoader label="Loading services…" />;

  // Only admin-created, enabled services assigned to this category/hub.
  const inHub = types.filter((t) => t.enabled && t.category && categorySlug(t.category) === category);
  const hubName =
    inHub[0]?.category ??
    FIXED_HUBS.find((h) => h.slug === category)?.name ??
    category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const Icon = hubIcon(hubName);
  const theme = hubTheme(hubName);
  const selected = inHub.find((t) => t.id === selectedId) ?? inHub[0];

  return (
    <div>
      {/* Hub header */}
      <div className="mb-6 flex items-center gap-4">
        <div className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.grad} text-white shadow-lg ${theme.shadow}`}>
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{hubName}</h1>
          <p className="text-sm text-slate-500">
            {inHub.length} service{inHub.length === 1 ? '' : 's'} in this category
          </p>
        </div>
      </div>

      {inHub.length === 0 || !selected ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-10 text-center shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">No services here yet</p>
          <p className="mt-1 text-xs text-slate-400">
            An admin can add services to this category from Admin → Application types.
          </p>
        </div>
      ) : (
        <>
          {/* Sub-service toggle */}
          <div className="mb-4 inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {inHub.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  selected.id === t.id ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          {/* Preview of the selected service */}
          <div className="relative overflow-hidden rounded-3xl border border-white/60 bg-white/70 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
            <div className={`h-1.5 w-full bg-gradient-to-r ${theme.grad}`} />
            <span aria-hidden className={`pointer-events-none absolute -right-10 -top-4 h-40 w-40 rounded-full bg-gradient-to-br ${theme.glow} opacity-10 blur-2xl`} />

            <div className="relative p-6">
              <div className="flex items-start gap-4">
                <span className={`flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.grad} text-white shadow-lg ${theme.shadow}`}>
                  <FileText className="h-6 w-6" />
                </span>
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-xl font-bold text-slate-900">{selected.name}</h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${
                        selected.chargePaise > 0 ? 'bg-amber-50 text-amber-700 ring-amber-100' : 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                      }`}
                    >
                      {selected.chargePaise > 0 ? `Fee ₹${selected.chargePaise / 100}` : 'Free'}
                    </span>
                  </div>
                  {selected.description && <p className="mt-1.5 text-sm text-slate-600">{selected.description}</p>}
                </div>
              </div>

              {selected.requiredDocuments.length > 0 && (
                <div className="mt-5">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Documents required</p>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {selected.requiredDocuments.map((doc, i) => (
                      <li key={i} className="flex items-center gap-2 text-sm text-slate-600">
                        <CheckCircle2 className="h-4 w-4 flex-shrink-0 text-emerald-500" />
                        {doc}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-6">
                <Link
                  to={`/apply/${selected.id}`}
                  className={`inline-flex items-center gap-2 rounded-xl bg-gradient-to-r ${theme.grad} px-6 py-3 text-sm font-semibold text-white shadow-md ${theme.shadow} transition-all duration-200 hover:gap-3 hover:shadow-lg`}
                >
                  Start application <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>

          {/* Operator's own applications for the selected service */}
          <AppliedForService key={selected.slug} typeSlug={selected.slug} />
        </>
      )}
    </div>
  );
}
