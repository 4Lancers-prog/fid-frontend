import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileText, Layers, Building2, type LucideIcon } from 'lucide-react';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { serviceSettingsApi } from '../../services/admin.service';
import { groupByCategory } from '../../lib/category';
import { navItems, NavItem } from '../../components/layout/navItems';
import { useAuthStore } from '../../store/authStore';
import { normaliseError } from '../../lib/api';
import { Alert } from '../../components/common/Alert';
import { FullPageLoader } from '../../components/common/Spinner';
import { useT } from '../../i18n';
import type { TKey } from '../../i18n/dictionary';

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
const MODULE_DESC: Record<string, string> = {
  '/vehicle-insurance': 'Two & four wheeler insurance leads and renewals.',
  '/trailer-certificate': 'Apply for and track Usha tailoring certificates.',
  '/loan-leads': 'Submit and follow up on loan leads.',
};

interface CardItem {
  key: string;
  to: string;
  title: string;
  description?: string;
  price?: string;
  icon: LucideIcon;
}
interface Group {
  name: string;
  theme: HubTheme;
  icon: LucideIcon;
  items: CardItem[];
}

export function ServicesPage() {
  const hasRole = useAuthStore((s) => s.hasRole);
  const t = useT();
  const [types, setTypes] = useState<ApplicationType[] | null>(null);
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([applicationTypesApi.list(), serviceSettingsApi.get().catch(() => ({ enabledServices: {} as Record<string, boolean> }))])
      .then(([list, s]) => { setTypes(list); setEnabled(s.enabledServices); })
      .catch((e) => setError(normaliseError(e).message));
  }, []);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!types) return <FullPageLoader label="Loading services…" />;

  // Only list services that are actually available (enabled) — for everyone, admins included.
  const serviceAllowed = (serviceType?: string) => !(serviceType && enabled && enabled[serviceType] === false);

  // Built-in service modules (gated by role + enabled) + uncategorised admin services → "General" group.
  const builtInItems: CardItem[] = navItems
    .filter((i: NavItem) => i.group === 'service-module' && (!i.roles || hasRole(...i.roles)) && serviceAllowed(i.serviceType))
    .map((i) => ({ key: i.to, to: i.to, title: t(i.labelKey as TKey), description: MODULE_DESC[i.to], icon: i.icon }));

  const enabledTypes = types.filter((ct) => ct.enabled);
  // Category hubs have their own sidebar links + pages; this page holds the built-in + uncategorised services.
  const { uncategorised } = groupByCategory(enabledTypes);

  const toCard = (ct: ApplicationType): CardItem => ({
    key: ct.id,
    to: `/apply/${ct.id}`,
    title: ct.name,
    description: ct.description,
    price: ct.chargePaise > 0 ? `₹${ct.chargePaise / 100}` : 'Free',
    icon: FileText,
  });

  const groups: Group[] = [];
  const general = [...builtInItems, ...uncategorised.map(toCard)];
  if (general.length) groups.push({ name: 'Government Services', theme: hubTheme('general'), icon: Building2, items: general });

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">{t('nav.services')}</h1>
        <p className="text-sm text-slate-500">All services available to you, grouped by category.</p>
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-10 text-center shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <Layers className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">No services available</p>
        </div>
      ) : (
        <div className="space-y-8">
          {groups.map((g) => (
            <section key={g.name}>
              <div className="mb-3 flex items-center gap-3">
                <span className={`flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br ${g.theme.grad} text-white shadow-md ${g.theme.shadow}`}>
                  <g.icon className="h-5 w-5" />
                </span>
                <h2 className="text-lg font-bold text-slate-800">{g.name}</h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-500">{g.items.length}</span>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {g.items.map((item) => (
                  <Link
                    key={item.key}
                    to={item.to}
                    className={`group relative flex flex-col overflow-hidden rounded-3xl border border-white/60 bg-white/70 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl transition duration-200 hover:-translate-y-1.5 hover:shadow-2xl hover:shadow-slate-900/10 ${g.theme.ring}`}
                  >
                    <div className={`h-1.5 w-full bg-gradient-to-r ${g.theme.grad}`} />
                    <span aria-hidden className={`pointer-events-none absolute -right-8 -top-2 h-28 w-28 rounded-full bg-gradient-to-br ${g.theme.glow} opacity-10 blur-2xl transition-opacity duration-200 group-hover:opacity-30`} />
                    <div className="relative flex flex-1 flex-col gap-3 p-5">
                      <span className={`flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br ${g.theme.grad} text-white shadow-lg ${g.theme.shadow} transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105`}>
                        <item.icon className="h-6 w-6" />
                      </span>
                      <div className="flex-1">
                        <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                        {item.description && <p className="mt-1 text-sm text-slate-500 line-clamp-2">{item.description}</p>}
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        {item.price ? (
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ring-1 ${item.price === 'Free' ? 'bg-emerald-50 text-emerald-700 ring-emerald-100' : 'bg-amber-50 text-amber-700 ring-amber-100'}`}>
                            {item.price}
                          </span>
                        ) : <span />}
                        <span className={`inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r ${g.theme.grad} px-4 py-1.5 text-sm font-semibold text-white shadow-md ${g.theme.shadow} transition-all duration-200 group-hover:gap-2.5`}>
                          Open <ArrowRight className="h-4 w-4" />
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
