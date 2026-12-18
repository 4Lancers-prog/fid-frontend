import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { X, FileText, Landmark, Car, CreditCard, Layers, type LucideIcon } from 'lucide-react';
import logo from '../../assets/logo';
import { navItems, NavItem } from './navItems';
import { useAuthStore } from '../../store/authStore';
import { serviceSettingsApi } from '../../services/admin.service';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { groupByCategory, ServiceHub } from '../../lib/category';
import { Badge } from '../common/Badge';
import { useT } from '../../i18n';
import type { TKey } from '../../i18n/dictionary';

/** Pick an icon for a service hub based on its name. */
function hubIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur')) return Landmark;
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv')) return Car;
  if (n.includes('pan') || n.includes('card') || n.includes('tax')) return CreditCard;
  return Layers;
}

export function Sidebar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const hasRole = useAuthStore((s) => s.hasRole);
  const user = useAuthStore((s) => s.user);
  const t = useT();
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null);
  const [customTypes, setCustomTypes] = useState<ApplicationType[]>([]);

  useEffect(() => {
    serviceSettingsApi.get().then((r) => setEnabled(r.enabledServices)).catch(() => setEnabled(null));
    // Custom application types (operators only see enabled ones — enforced server-side).
    applicationTypesApi.list().then((list) => setCustomTypes(list.filter((t) => t.enabled))).catch(() => setCustomTypes([]));
  }, []);

  // Operators (non-admins) shouldn't see services an admin has disabled.
  const isCustomer = user?.role === 'operator';

  const visible = (item: NavItem) =>
    (!item.roles || hasRole(...item.roles)) &&
    !(isCustomer && item.serviceType && enabled && enabled[item.serviceType] === false);

  const mainItems = navItems.filter((i) => i.group === 'main' && visible(i));
  const serviceItems = navItems.filter((i) => i.group === 'services' && visible(i));
  const accountItems = navItems.filter((i) => i.group === 'account' && visible(i));

  // Admin-created services → named hubs + standalone (uncategorised) items.
  const { hubs, uncategorised } = groupByCategory(customTypes);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
      isActive
        ? 'bg-white/15 text-white shadow-lg shadow-black/20 ring-1 ring-white/25'
        : 'text-slate-300/90 hover:bg-white/10 hover:text-white'
    }`;

  const iconChip = (isActive: boolean) =>
    `flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg transition-all duration-200 ${
      isActive
        ? 'bg-gradient-to-br from-sky-400 to-brand-500 text-white shadow-md shadow-sky-500/40'
        : 'bg-white/5 text-slate-300 ring-1 ring-white/10 group-hover:bg-white/10 group-hover:text-white'
    }`;

  const accentBar = (isActive: boolean) => (
    <span
      aria-hidden
      className={`absolute left-0 top-1/2 h-6 w-1 -translate-y-1/2 rounded-r-full bg-gradient-to-b from-sky-400 to-brand-400 transition-opacity duration-200 ${
        isActive ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );

  const renderNav = (item: NavItem) => (
    <NavLink key={item.to} to={item.to} end={item.to === '/dashboard'} onClick={onClose} className={linkClass}>
      {({ isActive }) => (
        <>
          {accentBar(isActive)}
          <span className={iconChip(isActive)}>
            <item.icon className="h-4.5 w-4.5" />
          </span>
          <span className="flex-1">{t(item.labelKey as TKey)}</span>
          {!item.ready && <Badge tone="amber">{t('common.soon')}</Badge>}
        </>
      )}
    </NavLink>
  );

  const renderHub = (hub: ServiceHub) => {
    const Icon = hubIcon(hub.name);
    return (
      <NavLink key={hub.slug} to={`/services/${hub.slug}`} onClick={onClose} className={linkClass}>
        {({ isActive }) => (
          <>
            {accentBar(isActive)}
            <span className={iconChip(isActive)}>
              <Icon className="h-4.5 w-4.5" />
            </span>
            <span className="flex-1">{hub.name}</span>
            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-slate-200">{hub.types.length}</span>
          </>
        )}
      </NavLink>
    );
  };

  const renderCustom = (ct: ApplicationType) => (
    <NavLink key={ct.id} to={`/apply/${ct.id}`} onClick={onClose} className={linkClass}>
      {({ isActive }) => (
        <>
          {accentBar(isActive)}
          <span className={iconChip(isActive)}>
            <FileText className="h-4.5 w-4.5" />
          </span>
          <span className="flex-1">{ct.name}</span>
        </>
      )}
    </NavLink>
  );

  const hasServices = serviceItems.length > 0 || hubs.length > 0 || uncategorised.length > 0;

  return (
    <>
      {/* Mobile backdrop */}
      {open && <div className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm lg:hidden" onClick={onClose} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col overflow-hidden border-r border-white/10 bg-gradient-to-b from-brand-800 via-brand-900 to-slate-950 shadow-2xl shadow-brand-900/50 transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Ambient glow accents */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-16 -top-20 h-56 w-56 rounded-full bg-sky-500/25 blur-3xl" />
          <div className="absolute -right-20 top-1/3 h-52 w-52 rounded-full bg-brand-400/20 blur-3xl" />
          <div className="absolute -left-10 bottom-0 h-56 w-56 rounded-full bg-gold-500/15 blur-3xl" />
        </div>

        {/* Header */}
        <div className="relative flex items-center justify-between gap-2 border-b border-white/10 px-5 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center rounded-xl bg-white/95 px-2.5 py-1.5 shadow-lg shadow-black/20 ring-1 ring-white/40">
              <img src={logo} alt="Digital Karnataka" className="h-9 w-auto" />
            </span>
            <div className="leading-tight">
              <p className="text-sm font-semibold text-white">Digital Karnataka</p>
              <p className="text-[11px] font-medium text-sky-300/80">Farmer Services Portal</p>
            </div>
          </div>
          <button
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="relative flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {mainItems.map(renderNav)}

          {hasServices && (
            <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-sky-300/70">Services</p>
          )}
          {serviceItems.map(renderNav)}
          {hubs.map(renderHub)}
          {uncategorised.map(renderCustom)}

          {accountItems.length > 0 && (
            <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-sky-300/70">Account</p>
          )}
          {accountItems.map(renderNav)}
        </nav>

        {/* Footer */}
        <div className="relative border-t border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-2 text-[11px] font-medium text-slate-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.6)]" />
            Phase 1 foundation · v0.2
          </div>
        </div>
      </aside>
    </>
  );
}
