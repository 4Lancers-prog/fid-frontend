import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowRight, FileText, Landmark, Car, CreditCard, Layers, FolderOpen, type LucideIcon } from 'lucide-react';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { categorySlug, FIXED_HUBS } from '../../lib/category';
import { normaliseError } from '../../lib/api';
import { Alert } from '../../components/common/Alert';
import { FullPageLoader } from '../../components/common/Spinner';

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applicationTypesApi
      .list()
      .then(setTypes)
      .catch((e) => setError(normaliseError(e).message));
  }, []);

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

      {inHub.length === 0 ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-10 text-center shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">No services here yet</p>
          <p className="mt-1 text-xs text-slate-400">
            An admin can add services to this category from Admin → Application types.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {inHub.map((t) => (
            <Link
              key={t.id}
              to={`/apply/${t.id}`}
              className={`group relative flex flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/70 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl transition duration-200 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-slate-900/10 ${theme.ring}`}
            >
              {/* top accent band */}
              <div className={`h-1.5 w-full bg-gradient-to-r ${theme.grad}`} />
              {/* soft themed glow */}
              <span aria-hidden className={`pointer-events-none absolute -right-8 -top-2 h-28 w-28 rounded-full bg-gradient-to-br ${theme.glow} opacity-10 blur-2xl transition-opacity duration-200 group-hover:opacity-30`} />

              <div className="relative flex flex-1 flex-col gap-3 p-5">
                <span className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.grad} text-white shadow-lg ${theme.shadow} transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105`}>
                  <FileText className="h-6 w-6" />
                </span>

                <div className="flex-1">
                  <h3 className="text-base font-bold text-slate-900">{t.name}</h3>
                  {t.description && <p className="mt-1 text-sm text-slate-500 line-clamp-2">{t.description}</p>}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${
                      t.chargePaise > 0 ? 'bg-amber-50 text-amber-700 ring-amber-100' : 'bg-emerald-50 text-emerald-700 ring-emerald-100'
                    }`}
                  >
                    {t.chargePaise > 0 ? `₹${t.chargePaise / 100}` : 'Free'}
                  </span>
                  <span className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${theme.grad} px-4 py-1.5 text-sm font-semibold text-white shadow-md ${theme.shadow} transition-all duration-200 group-hover:gap-2.5`}>
                    Open <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
