import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { X } from 'lucide-react';
import logo from '../../assets/logo';
import { FileText } from 'lucide-react';
import { navItems } from './navItems';
import { useAuthStore } from '../../store/authStore';
import { serviceSettingsApi } from '../../services/admin.service';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { Badge } from '../common/Badge';
import { useT } from '../../i18n';
import type { TKey } from '../../i18n/dictionary';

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

  return (
    <>
      {/* Mobile backdrop */}
      {open && <div className="fixed inset-0 z-30 bg-black/40 lg:hidden" onClick={onClose} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center rounded-xl bg-white px-2.5 py-1.5 shadow-sm ring-1 ring-slate-200">
              <img src={logo} alt="Digital Karnataka" className="h-9 w-auto" />
            </span>
          </div>
          <button className="rounded p-1 text-slate-400 hover:bg-slate-100 lg:hidden" onClick={onClose} aria-label="Close menu">
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {navItems
            .filter((item) => !item.roles || hasRole(...item.roles))
            .filter((item) => !(isCustomer && item.serviceType && enabled && enabled[item.serviceType] === false))
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/dashboard'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                <item.icon className="h-4.5 w-4.5 flex-shrink-0" />
                <span className="flex-1">{t(item.labelKey as TKey)}</span>
                {!item.ready && <Badge tone="amber">{t('common.soon')}</Badge>}
              </NavLink>
            ))}

          {/* Custom application types defined by the admin */}
          {customTypes.length > 0 && (
            <div className="pt-3">
              <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">More Services</p>
              {customTypes.map((ct) => (
                <NavLink
                  key={ct.id}
                  to={`/apply/${ct.id}`}
                  onClick={onClose}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                      isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-50'
                    }`
                  }
                >
                  <FileText className="h-4.5 w-4.5 flex-shrink-0" />
                  <span className="flex-1">{ct.name}</span>
                </NavLink>
              ))}
            </div>
          )}
        </nav>

        <div className="border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400">
          Phase 1 foundation · v0.1
        </div>
      </aside>
    </>
  );
}
