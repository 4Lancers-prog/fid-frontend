import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, IdCard, Car, Truck, Landmark, Clock, CheckCircle2, XCircle, Wallet, ArrowRight, Layers, CreditCard, FileText, type LucideIcon } from 'lucide-react';
import { getDashboardStats } from '../../services/dashboard.service';
import type { DashboardStats } from '../../types';
import { normaliseError } from '../../lib/api';
import { Card } from '../../components/common/Card';
import { FullPageLoader } from '../../components/common/Spinner';
import { Alert } from '../../components/common/Alert';
import { useAuthStore } from '../../store/authStore';
import { navItems, NavItem } from '../../components/layout/navItems';
import { serviceSettingsApi } from '../../services/admin.service';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { groupByCategory } from '../../lib/category';
import { useT } from '../../i18n';
import type { TKey } from '../../i18n/dictionary';

const statCards = [
  { key: 'farmers', labelKey: 'dash.stat.farmers', icon: Users, grad: 'from-brand-500 to-brand-700' },
  { key: 'fidCards', labelKey: 'dash.stat.fid', icon: IdCard, grad: 'from-sky-500 to-blue-600' },
  { key: 'vehicleApplications', labelKey: 'dash.stat.vehicle', icon: Car, grad: 'from-indigo-500 to-violet-600', serviceType: 'vehicle' },
  { key: 'trailerApplications', labelKey: 'dash.stat.trailer', icon: Truck, grad: 'from-amber-500 to-orange-600', serviceType: 'trailer' },
  { key: 'loanLeads', labelKey: 'dash.stat.loan', icon: Landmark, grad: 'from-rose-500 to-pink-600', serviceType: 'loan' },
  { key: 'pending', labelKey: 'dash.stat.pending', icon: Clock, grad: 'from-amber-500 to-yellow-600' },
  { key: 'completed', labelKey: 'dash.stat.completed', icon: CheckCircle2, grad: 'from-emerald-500 to-green-600' },
  { key: 'rejected', labelKey: 'dash.stat.rejected', icon: XCircle, grad: 'from-red-500 to-rose-600' },
] as const;

function hubIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur')) return Landmark;
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv')) return Car;
  if (n.includes('pan') || n.includes('card') || n.includes('tax')) return CreditCard;
  return Layers;
}

// Per-tool accent gradient so each quick-access tile is distinct.
const TOOL_GRAD: Record<string, string> = {
  '/documents': 'from-rose-500 to-pink-600',
  '/fid': 'from-sky-500 to-blue-600',
  '/lookup': 'from-emerald-500 to-green-600',
  '/vehicle-insurance': 'from-indigo-500 to-violet-600',
  '/trailer-certificate': 'from-amber-500 to-orange-600',
  '/loan-leads': 'from-emerald-500 to-teal-600',
};
const toolGrad = (to: string) => TOOL_GRAD[to] ?? 'from-brand-500 to-brand-700';
function hubGrad(name: string): string {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur')) return 'from-emerald-500 to-teal-600';
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv')) return 'from-sky-500 to-blue-600';
  if (n.includes('pan') || n.includes('card') || n.includes('tax')) return 'from-amber-500 to-orange-600';
  return 'from-brand-500 to-brand-700';
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const hasRole = useAuthStore((s) => s.hasRole);
  const t = useT();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null);
  const [customTypes, setCustomTypes] = useState<ApplicationType[]>([]);

  // Only operators apply for services; admins review in Admin → Applications.
  const isOperator = user?.role === 'operator';

  useEffect(() => {
    getDashboardStats()
      .then(setStats)
      .catch((e) => setError(normaliseError(e).message));
    serviceSettingsApi.get().then((r) => setEnabled(r.enabledServices)).catch(() => setEnabled(null));
    if (isOperator) {
      applicationTypesApi.list().then((list) => setCustomTypes(list.filter((ct) => ct.enabled))).catch(() => setCustomTypes([]));
    }
  }, [isOperator]);

  // Only show services that are actually available (enabled) — for everyone, admins included.
  const serviceAllowed = (serviceType?: string) => !(serviceType && enabled && enabled[serviceType] === false);
  const navVisible = (item: NavItem) => (!item.roles || hasRole(...item.roles)) && serviceAllowed(item.serviceType);

  // Quick-access tiles: enabled built-in tools/services + admin-created hubs + standalone custom services.
  const quickTools = navItems.filter((i) => i.to !== '/dashboard' && (i.group === 'main' || i.group === 'service-module') && navVisible(i));
  const { hubs, uncategorised } = isOperator ? groupByCategory(customTypes) : { hubs: [], uncategorised: [] };

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!stats) return <FullPageLoader label="Loading dashboard…" />;

  const visibleStats = statCards.filter((c) => serviceAllowed((c as { serviceType?: string }).serviceType));

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('dash.welcome')}, {user?.name?.split(' ')[0] ?? ''} 👋</h1>
        <p className="text-sm text-slate-500">{t('dash.overview')}</p>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
        <Card className="col-span-2 flex items-center justify-between bg-gradient-to-br from-brand-600 to-gold-500 text-white sm:col-span-3 xl:col-span-1">
          <div>
            <p className="text-sm opacity-90">{t('dash.walletBalance')}</p>
            <p className="text-2xl font-bold">₹{(stats.walletBalance / 100).toFixed(2)}</p>
          </div>
          <Wallet className="h-8 w-8 opacity-80" />
        </Card>

        {visibleStats.map(({ key, labelKey, icon: Icon, grad }) => (
          <Card key={key} className="group relative flex items-center gap-3 overflow-hidden transition duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-slate-900/10">
            <span aria-hidden className={`pointer-events-none absolute -right-5 -top-5 h-20 w-20 rounded-full bg-gradient-to-br ${grad} opacity-10 blur-xl transition-opacity duration-200 group-hover:opacity-20`} />
            <span className={`relative flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${grad} text-white shadow-md transition-transform duration-200 group-hover:scale-105`}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="relative">
              <p className="text-2xl font-bold leading-none text-slate-900">{stats.totals[key as keyof typeof stats.totals]}</p>
              <p className="mt-1 text-xs font-medium text-slate-500">{t(labelKey)}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Quick access to the services available to this user */}
      {(quickTools.length > 0 || hubs.length > 0 || uncategorised.length > 0) && (
        <div className="mb-6">
          <h2 className="mb-3 text-sm font-bold text-slate-700">Quick access</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {quickTools.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="group flex items-center gap-3 rounded-2xl border border-white/60 bg-white/65 p-4 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl transition hover:-translate-y-0.5 hover:ring-brand-200"
              >
                <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${toolGrad(item.to)} text-white shadow-md transition-transform duration-200 group-hover:scale-105`}>
                  <item.icon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{t(item.labelKey as TKey)}</span>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </Link>
            ))}

            {hubs.map((hub) => {
              const Icon = hubIcon(hub.name);
              return (
                <Link
                  key={hub.slug}
                  to={`/services/${hub.slug}`}
                  className="group flex items-center gap-3 rounded-2xl border border-white/60 bg-white/65 p-4 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl transition hover:-translate-y-0.5 hover:ring-brand-200"
                >
                  <span className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br ${hubGrad(hub.name)} text-white shadow-md transition-transform duration-200 group-hover:scale-105`}>
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{hub.name}</span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">{hub.types.length}</span>
                </Link>
              );
            })}

            {uncategorised.map((ct) => (
              <Link
                key={ct.id}
                to={`/apply/${ct.id}`}
                className="group flex items-center gap-3 rounded-2xl border border-white/60 bg-white/65 p-4 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl transition hover:-translate-y-0.5 hover:ring-brand-200"
              >
                <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md shadow-brand-600/30">
                  <FileText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1 text-sm font-semibold text-slate-800">{ct.name}</span>
                <ArrowRight className="h-4 w-4 flex-shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-500" />
              </Link>
            ))}
          </div>
        </div>
      )}

      <Card>
        <h2 className="mb-3 text-sm font-bold text-slate-700">{t('dash.recent')}</h2>
        {stats.recentActivities.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-400">{t('dash.noActivity')}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {stats.recentActivities.map((a) => (
              <li key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-slate-700">{a.title}</span>
                <span className="text-xs text-slate-400">{new Date(a.at).toLocaleString()}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
