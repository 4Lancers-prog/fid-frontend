import {
  LayoutDashboard, IdCard, Search, Car, Truck,
  Landmark, ScanLine, Wallet, QrCode, FileText, ShieldCheck, BarChart3, LayoutGrid, LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../../types';

export type NavGroup = 'main' | 'services' | 'account' | 'service-module';

export interface NavItem {
  label: string;
  labelKey: string;
  serviceType?: string;
  to: string;
  icon: LucideIcon;
  roles?: UserRole[]; // undefined = visible to all authenticated users
  ready?: boolean;    // false = module not yet implemented (Phase 1)
  group?: NavGroup;   // which sidebar section the item belongs to
}

export const navItems: NavItem[] = [
  // Main
  { label: 'Dashboard', labelKey: 'nav.dashboard', to: '/dashboard', icon: LayoutDashboard, ready: true, group: 'main' },
  { label: 'Document Scanner', labelKey: 'nav.documents', to: '/documents', icon: ScanLine, roles: ['admin', 'operator'], ready: true, group: 'main' },
  { label: 'FID Card Maker', labelKey: 'nav.fid', to: '/fid', icon: IdCard, roles: ['admin', 'operator'], ready: true, group: 'main' },
  { label: 'FRUITS / K-Kisan Lookup', labelKey: 'nav.lookup', to: '/lookup', icon: Search, roles: ['admin', 'operator'], ready: true, group: 'main' },

  // Services: a single sidebar link that opens the Services page (all services grouped as cards).
  { label: 'Services', labelKey: 'nav.services', to: '/services', icon: LayoutGrid, roles: ['admin', 'operator'], ready: true, group: 'services' },

  // Built-in service modules — NOT shown directly in the sidebar; they appear as cards on the Services page.
  { label: 'Vehicle Insurance', labelKey: 'nav.vehicle', to: '/vehicle-insurance', icon: Car, roles: ['admin', 'operator'], serviceType: 'vehicle', ready: true, group: 'service-module' },
  { label: 'Usha Tailoring Certificate', labelKey: 'nav.trailer', to: '/trailer-certificate', icon: Truck, roles: ['admin', 'operator'], serviceType: 'trailer', ready: true, group: 'service-module' },
  { label: 'Loan Leads', labelKey: 'nav.loan', to: '/loan-leads', icon: Landmark, roles: ['admin', 'operator'], serviceType: 'loan', ready: true, group: 'service-module' },

  // Account
  { label: 'Wallet', labelKey: 'nav.wallet', to: '/wallet', icon: Wallet, ready: true, group: 'account' },
  { label: 'Payments', labelKey: 'nav.payments', to: '/payments', icon: QrCode, ready: true, group: 'account' },
  { label: 'Applications', labelKey: 'nav.applications', to: '/applications', icon: FileText, roles: ['admin'], ready: true, group: 'account' },
  { label: 'Reports', labelKey: 'nav.reports', to: '/reports', icon: BarChart3, roles: ['super_admin', 'admin'], ready: true, group: 'account' },
  { label: 'Admin', labelKey: 'nav.admin', to: '/admin', icon: ShieldCheck, roles: ['super_admin', 'admin'], ready: true, group: 'account' },
];
