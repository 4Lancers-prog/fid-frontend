import { useEffect, useState, useCallback } from 'react';
import { useT } from '../../i18n';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Plus, Pencil, Wallet, ShieldCheck, ScrollText, ClipboardCheck, CheckCircle2, XCircle, ListChecks, KeyRound, Copy, Check, LayoutGrid, Download, Eye, Mail, Phone, Calendar, Fingerprint, CircleUser, IndianRupee, ReceiptText, FileText } from 'lucide-react';
import { ApplicationTypesTab } from './ApplicationTypesTab';
import { usersApi, auditApi, serviceSettingsApi, type AuditEntry } from '../../services/admin.service';
import { createUserSchema } from '../../schemas';
import type { User, UserRole, FieldError } from '../../types';
import { normaliseError } from '../../lib/api';
import { refreshWallet } from '../../lib/walletBus';
import { Card } from '../../components/common/Card';
import { Button } from '../../components/common/Button';
import { Input } from '../../components/common/Input';
import { Select } from '../../components/common/Select';
import { TextArea } from '../../components/common/TextArea';
import { FormField } from '../../components/common/FormField';
import { Modal } from '../../components/common/Modal';
import { Alert } from '../../components/common/Alert';
import { Badge } from '../../components/common/Badge';
import { EmptyState } from '../../components/common/EmptyState';
import { FullPageLoader } from '../../components/common/Spinner';

const ROLES: { value: UserRole; label: string }[] = [
  { value: 'super_admin', label: 'Super Admin' },
  { value: 'admin', label: 'Admin' },
  { value: 'operator', label: 'Operator' },
];
const roleLabel = (r: string) => ROLES.find((x) => x.value === r)?.label ?? r;

export function AdminPage() {
  const t = useT();
  const [tab, setTab] = useState<'users' | 'registrations' | 'services' | 'apptypes' | 'audit'>('registrations');
  const tabCls = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-md px-3 py-2 font-medium ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-50'}`;
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-xl font-bold text-slate-800">{t('page.admin.t')}</h1>
        <p className="text-sm text-slate-500">Approve registrations, manage users and review the audit trail.</p>
      </div>
      <div className="mb-5 flex gap-1 rounded-lg border border-slate-200 bg-white p-1 text-sm">
        <button onClick={() => setTab('registrations')} className={tabCls(tab === 'registrations')}>
          <ClipboardCheck className="h-4 w-4" /> Registrations
        </button>
        <button onClick={() => setTab('users')} className={tabCls(tab === 'users')}>
          <ShieldCheck className="h-4 w-4" /> Users &amp; Roles
        </button>
        <button onClick={() => setTab('services')} className={tabCls(tab === 'services')}>
          <ListChecks className="h-4 w-4" /> Services
        </button>
        <button onClick={() => setTab('apptypes')} className={tabCls(tab === 'apptypes')}>
          <LayoutGrid className="h-4 w-4" /> Applications
        </button>
        <button onClick={() => setTab('audit')} className={tabCls(tab === 'audit')}>
          <ScrollText className="h-4 w-4" /> Audit Log
        </button>
      </div>
      {tab === 'registrations' ? <RegistrationsTab /> : tab === 'users' ? <UsersTab /> : tab === 'services' ? <ServicesTab /> : tab === 'apptypes' ? <ApplicationTypesTab /> : <AuditTab />}
    </div>
  );
}

function RegistrationsTab() {
  const [items, setItems] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [roles, setRoles] = useState<Record<string, UserRole>>({});
  const [proof, setProof] = useState<{ name: string; img?: string; utr?: string; amount?: number } | null>(null);
  const [proofLoading, setProofLoading] = useState(false);

  const load = async () => {
    setError(null);
    try {
      const res = await usersApi.list({ approvalStatus: 'pending', limit: 100 });
      setItems(res.items);
    } catch (e) {
      setError(normaliseError(e).message);
    }
  };
  useEffect(() => { load(); }, []);

  const showToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 4000); };

  const approve = async (u: User) => {
    setBusyId(u.id); setError(null);
    try {
      await usersApi.approve(u.id, roles[u.id] ?? 'operator');
      showToast(`Approved ${u.name}.`);
      load();
    } catch (e) { setError(normaliseError(e).message); } finally { setBusyId(null); }
  };
  const reject = async (u: User) => {
    setBusyId(u.id); setError(null);
    try {
      await usersApi.reject(u.id);
      showToast(`Rejected ${u.name}.`);
      load();
    } catch (e) { setError(normaliseError(e).message); } finally { setBusyId(null); }
  };
  const viewProof = async (u: User) => {
    setProofLoading(true);
    try {
      const full = await usersApi.get(u.id);
      setProof({ name: u.name, img: full.registrationPaymentProof, utr: u.registrationPaymentUtr, amount: full.registrationPaymentAmountRupees });
    } catch (e) { setError(normaliseError(e).message); } finally { setProofLoading(false); }
  };

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!items) return <FullPageLoader label="Loading registrations…" />;

  return (
    <div>
      {toast && <div className="mb-4"><Alert tone="success">{toast}</Alert></div>}
      {items.length === 0 ? (
        <EmptyState title="No pending registrations" description="New sign-ups awaiting approval will appear here." />
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Name</th>
                  <th className="px-4 py-3 font-semibold">Email</th>
                  <th className="px-4 py-3 font-semibold">Mobile</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Approve as</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{u.name}</td>
                    <td className="px-4 py-3 text-slate-600">{u.email}</td>
                    <td className="px-4 py-3 text-slate-600">{u.mobile || '—'}</td>
                    <td className="px-4 py-3 text-xs">
                      {u.registrationPaymentUtr ? (
                        <button onClick={() => viewProof(u)} className="text-sky-600 underline">
                          {u.registrationPaymentUtr}{u.registrationPaymentAmountRupees ? ` · ₹${u.registrationPaymentAmountRupees}` : ''}
                        </button>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Select value={roles[u.id] ?? 'operator'} onChange={(e) => setRoles((r) => ({ ...r, [u.id]: e.target.value as UserRole }))} className="max-w-[160px]">
                        {ROLES.filter((r) => r.value !== 'super_admin').map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                      </Select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => approve(u)} disabled={busyId === u.id} className="inline-flex items-center gap-1 rounded-md bg-brand-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-60">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                        </button>
                        <button onClick={() => reject(u)} disabled={busyId === u.id} className="inline-flex items-center gap-1 rounded-md bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">
                          <XCircle className="h-3.5 w-3.5" /> Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

function UsersTab() {
  const [data, setData] = useState<{ items: User[]; total: number } | null>(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<User | null>(null);
  const [detailTarget, setDetailTarget] = useState<User | null>(null);
  const [walletTarget, setWalletTarget] = useState<User | null>(null);
  const [resetTarget, setResetTarget] = useState<User | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setData(await usersApi.list({ search: search.trim() || undefined, role: roleFilter || undefined, limit: 50 }));
    } catch (e) {
      setError(normaliseError(e).message);
    }
  }, [search, roleFilter]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(null), 4000);
  };

  // Export the currently loaded users to a CSV file.
  const exportCsv = () => {
    const rows = data?.items ?? [];
    if (!rows.length) { showToast('No users to export.'); return; }
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = ['Name', 'Email', 'Login ID', 'Role', 'Status', 'Created'];
    const lines = rows.map((u) =>
      [u.name, u.email, u.loginId ?? '', roleLabel(u.role), u.isActive ? 'Active' : 'Inactive', u.createdAt ? new Date(u.createdAt).toLocaleString() : '']
        .map(esc)
        .join(','),
    );
    const csv = [header.map(esc).join(','), ...lines].join('\r\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative">
      {toast && <div className="mb-4"><Alert tone="success">{toast}</Alert></div>}
      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}

      <div className="mb-4 rounded-2xl border border-white/60 bg-white/55 p-4 shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
        <div className="flex flex-wrap items-center gap-3">
          <Input placeholder="Search name, email or mobile…" value={search} onChange={(e) => setSearch(e.target.value)} className="min-w-[200px] flex-1 bg-white/70" />
          <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="max-w-[200px] bg-white/70">
            <option value="">All roles</option>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
          <Button variant="ghost" onClick={exportCsv}><Download className="h-4 w-4" /> Export</Button>
          <Button onClick={() => setCreateOpen(true)}><Plus className="h-4 w-4" /> New User</Button>
        </div>
      </div>

      {!data ? (
        <FullPageLoader label="Loading users…" />
      ) : data.items.length === 0 ? (
        <EmptyState title="No users found" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/60 bg-white/55 shadow-xl shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-white/50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Contact</th>
                  <th className="px-4 py-3 font-semibold">Login ID</th>
                  <th className="px-4 py-3 font-semibold">Role</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/50">
                {data.items.map((u) => (
                  <tr key={u.id} className="transition hover:bg-white/60">
                    <td className="px-4 py-3">
                      <button onClick={() => setDetailTarget(u)} className="flex items-center gap-3 text-left">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-xs font-bold text-white shadow-sm">{initials(u.name)}</span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-800 hover:text-brand-700">{u.name}</span>
                          <span className="block truncate text-xs text-slate-400">{u.approvalStatus === 'pending' ? 'Awaiting approval' : u.approvalStatus === 'rejected' ? 'Rejected' : 'Approved'}</span>
                        </span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-slate-600">
                      <span className="block truncate">{u.email}</span>
                      <span className="block text-xs text-slate-400">{u.mobile || '—'}</span>
                    </td>
                    <td className="px-4 py-3">{u.loginId ? <span className="font-mono text-xs text-slate-600">{u.loginId}</span> : <span className="text-slate-300">—</span>}</td>
                    <td className="px-4 py-3"><Badge tone="sky">{roleLabel(u.role)}</Badge></td>
                    <td className="px-4 py-3">{u.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end gap-1.5">
                        <button onClick={() => setDetailTarget(u)} className="inline-flex items-center gap-1 rounded-lg border border-white/70 bg-white/60 px-2 py-1 text-xs font-medium text-slate-600 backdrop-blur transition hover:bg-white"><Eye className="h-3 w-3" /> View</button>
                        <button onClick={() => setEditTarget(u)} className="inline-flex items-center gap-1 rounded-lg border border-white/70 bg-white/60 px-2 py-1 text-xs font-medium text-slate-600 backdrop-blur transition hover:bg-white"><Pencil className="h-3 w-3" /> Edit</button>
                        <button onClick={() => setResetTarget(u)} className="inline-flex items-center gap-1 rounded-lg border border-white/70 bg-white/60 px-2 py-1 text-xs font-medium text-slate-600 backdrop-blur transition hover:bg-white"><KeyRound className="h-3 w-3" /> Reset</button>
                        <button onClick={() => setWalletTarget(u)} className="inline-flex items-center gap-1 rounded-lg border border-white/70 bg-white/60 px-2 py-1 text-xs font-medium text-slate-600 backdrop-blur transition hover:bg-white"><Wallet className="h-3 w-3" /> Top-up</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <UserDetailModal
        target={detailTarget}
        onClose={() => setDetailTarget(null)}
        onEdit={(u) => { setDetailTarget(null); setEditTarget(u); }}
      />
      <CreateUserModal open={createOpen} onClose={() => setCreateOpen(false)} onDone={() => { setCreateOpen(false); load(); showToast('User created.'); }} />
      <EditUserModal target={editTarget} onClose={() => setEditTarget(null)} onDone={() => { setEditTarget(null); load(); showToast('User updated.'); }} />
      <ResetLinkModal target={resetTarget} onClose={() => setResetTarget(null)} />
      <WalletModal target={walletTarget} onClose={() => setWalletTarget(null)} onDone={() => { setWalletTarget(null); load(); refreshWallet(); showToast('Wallet credited.'); }} />
    </div>
  );
}

// First-letter avatar initials from a name.
function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('') || '?';
}

// Read-only "complete details" view for a user, including registration payment + proof.
function UserDetailModal({ target, onClose, onEdit }: { target: User | null; onClose: () => void; onEdit: (u: User) => void }) {
  const [full, setFull] = useState<(User & { registrationPaymentProof?: string; registrationPaymentAmountRupees?: number }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFull(null); setError(null);
    if (!target) return;
    usersApi.get(target.id).then(setFull).catch((e) => setError(normaliseError(e).message));
  }, [target]);

  const u = full ?? target;

  return (
    <Modal open={!!target} onClose={onClose} title="User details">
      {!u ? (
        <p className="py-6 text-center text-sm text-slate-400">Loading…</p>
      ) : (
        <div className="space-y-4">
          {error && <Alert tone="error">{error}</Alert>}

          <div className="flex items-center gap-3 rounded-2xl border border-white/60 bg-gradient-to-br from-brand-50/80 to-sky-50/60 p-4 ring-1 ring-black/5 backdrop-blur">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand-400 to-brand-600 text-lg font-bold text-white shadow">{initials(u.name)}</span>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold text-slate-800">{u.name}</p>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge tone="sky">{roleLabel(u.role)}</Badge>
                {u.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Inactive</Badge>}
                <Badge tone={u.approvalStatus === 'approved' ? 'green' : u.approvalStatus === 'pending' ? 'amber' : 'red'}>{u.approvalStatus}</Badge>
              </div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <DetailItem icon={Mail} label="Email" value={u.email} />
            <DetailItem icon={Phone} label="Mobile" value={u.mobile || '—'} />
            <DetailItem icon={Fingerprint} label="Login ID" value={u.loginId || '—'} mono />
            <DetailItem icon={CircleUser} label="Role" value={roleLabel(u.role)} />
            <DetailItem icon={Calendar} label="Registered on" value={u.createdAt ? new Date(u.createdAt).toLocaleString() : '—'} />
            <DetailItem icon={ShieldCheck} label="Account status" value={u.isActive ? 'Active' : 'Inactive'} />
          </div>

          {(u.registrationPaymentUtr || full?.registrationPaymentAmountRupees || full?.registrationPaymentProof) && (
            <div className="rounded-2xl border border-white/60 bg-white/60 p-4 ring-1 ring-black/5 backdrop-blur">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700"><ReceiptText className="h-4 w-4 text-brand-600" /> Registration payment</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <DetailItem icon={Fingerprint} label="Reference / UTR" value={u.registrationPaymentUtr || '—'} mono />
                <DetailItem icon={IndianRupee} label="Amount paid" value={full?.registrationPaymentAmountRupees != null ? `₹${full.registrationPaymentAmountRupees}` : '—'} />
              </div>
              {full?.registrationPaymentProof && (
                <a href={full.registrationPaymentProof} target="_blank" rel="noreferrer" className="mt-3 block">
                  <img src={full.registrationPaymentProof} alt="Payment proof" className="max-h-56 w-full rounded-xl border border-slate-200 object-contain" />
                  <span className="mt-1 block text-center text-xs text-brand-600 hover:underline">Open payment screenshot</span>
                </a>
              )}
            </div>
          )}

          {!!full?.registrationDocuments?.length && (
            <div className="rounded-2xl border border-white/60 bg-white/60 p-4 ring-1 ring-black/5 backdrop-blur">
              <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-700"><FileText className="h-4 w-4 text-brand-600" /> Documents uploaded at registration ({full.registrationDocuments.length})</p>
              <div className="grid gap-3 sm:grid-cols-2">
                {full.registrationDocuments.map((d, i) => {
                  const isImage = (d.mimeType || '').startsWith('image/') || /^data:image\//.test(d.data || '');
                  return (
                    <a key={i} href={d.data} target="_blank" rel="noreferrer" download={d.fileName || `document-${i + 1}`} className="group block overflow-hidden rounded-xl border border-white/60 bg-white/60 ring-1 ring-black/5 backdrop-blur transition hover:ring-brand-300">
                      {isImage && d.data ? (
                        <img src={d.data} alt={d.label || d.fileName || 'Document'} className="h-32 w-full object-cover" />
                      ) : (
                        <div className="flex h-32 w-full items-center justify-center bg-slate-50 text-slate-400"><FileText className="h-10 w-10" /></div>
                      )}
                      <div className="flex items-center justify-between gap-2 px-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate text-xs font-semibold text-slate-700">{d.label || d.fileName || `Document ${i + 1}`}</span>
                          {d.label && d.fileName && <span className="block truncate text-[11px] text-slate-400">{d.fileName}</span>}
                        </span>
                        <Download className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-brand-600" />
                      </div>
                    </a>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="ghost" onClick={onClose}>Close</Button>
            <Button type="button" onClick={() => onEdit(u)}><Pencil className="h-4 w-4" /> Edit details</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// A labelled field with an icon, used in the details view.
function DetailItem({ icon: Icon, label, value, mono }: { icon: typeof Mail; label: string; value: string; mono?: boolean }) {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-white/60 bg-white/50 p-3 ring-1 ring-black/5 backdrop-blur">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600"><Icon className="h-4 w-4" /></span>
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
        <p className={`truncate text-sm font-semibold text-slate-700 ${mono ? 'font-mono' : ''}`}>{value}</p>
      </div>
    </div>
  );
}

function CreateUserModal({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm<{ name: string; email: string; loginId?: string; password: string; role: UserRole }>({ resolver: zodResolver(createUserSchema as never) });
  useEffect(() => { if (open) { reset(); setFormError(null); } }, [open, reset]);

  const onSubmit = async (v: { name: string; email: string; loginId?: string; password: string; role: UserRole }) => {
    setFormError(null);
    try {
      await usersApi.create(v);
      onDone();
    } catch (e) {
      const err = normaliseError(e);
      err.fields?.forEach((fe: FieldError) => setError(fe.field as 'email' | 'name' | 'loginId' | 'password' | 'role', { message: fe.message }));
      setFormError(err.message);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Create User">
      {formError && <div className="mb-4"><Alert tone="error">{formError}</Alert></div>}
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FormField label="Name" htmlFor="u-name" required error={errors.name?.message}><Input id="u-name" hasError={!!errors.name} {...register('name')} /></FormField>
        <FormField label="Email" htmlFor="u-email" required error={errors.email?.message}><Input id="u-email" type="email" hasError={!!errors.email} {...register('email')} /></FormField>
        <FormField label="Login ID" htmlFor="u-loginid" error={errors.loginId?.message} hint="Leave blank to auto-generate in the admin format (operators). The user signs in with this ID or their email."><Input id="u-loginid" hasError={!!errors.loginId} placeholder="auto-generated if blank" {...register('loginId')} /></FormField>
        <FormField label="Temporary Password" htmlFor="u-pass" required error={errors.password?.message} hint="At least 8 characters with a letter and a number."><Input id="u-pass" type="text" hasError={!!errors.password} {...register('password')} /></FormField>
        <FormField label="Role" htmlFor="u-role" required error={errors.role?.message}>
          <Select id="u-role" defaultValue="" hasError={!!errors.role} {...register('role')}>
            <option value="" disabled>Select…</option>
            {ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </Select>
        </FormField>
        <div className="mt-2 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={isSubmitting}>Create</Button>
        </div>
      </form>
    </Modal>
  );
}

function EditUserModal({ target, onClose, onDone }: { target: User | null; onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [role, setRole] = useState<UserRole>('operator');
  const [isActive, setIsActive] = useState(true);
  const [loginId, setLoginId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (target) {
      setName(target.name); setEmail(target.email); setMobile(target.mobile ?? '');
      setRole(target.role); setIsActive(target.isActive); setLoginId(target.loginId ?? ''); setError(null);
    }
  }, [target]);

  const save = async () => {
    if (!target) return;
    setSaving(true); setError(null);
    try {
      const trimmedLogin = loginId.trim();
      const patch: Partial<{ name: string; email: string; mobile: string; loginId: string; role: UserRole; isActive: boolean }> = { role, isActive };
      if (name.trim() && name.trim() !== target.name) patch.name = name.trim();
      if (email.trim() && email.trim() !== target.email) patch.email = email.trim();
      if (mobile.trim() !== (target.mobile ?? '')) patch.mobile = mobile.trim();
      if (trimmedLogin && trimmedLogin !== (target.loginId ?? '')) patch.loginId = trimmedLogin;
      await usersApi.update(target.id, patch);
      onDone();
    } catch (e) { setError(normaliseError(e).message); } finally { setSaving(false); }
  };

  return (
    <Modal open={!!target} onClose={onClose} title={`Edit ${target?.name ?? ''}`}>
      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
      <FormField label="Full name" htmlFor="e-name" required><Input id="e-name" value={name} onChange={(e) => setName(e.target.value)} /></FormField>
      <FormField label="Email" htmlFor="e-email" required><Input id="e-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></FormField>
      <FormField label="Mobile" htmlFor="e-mobile" hint="10-digit mobile number."><Input id="e-mobile" inputMode="numeric" maxLength={10} value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="e.g. 9876543210" /></FormField>
      <FormField label="Login ID" htmlFor="e-loginid" hint="The operator can sign in with this ID (or their email) and password."><Input id="e-loginid" value={loginId} onChange={(e) => setLoginId(e.target.value)} placeholder="e.g. operator001" /></FormField>
      <FormField label="Role" htmlFor="e-role"><Select id="e-role" value={role} onChange={(e) => setRole(e.target.value as UserRole)}>{ROLES.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}</Select></FormField>
      <label className="mb-4 flex items-center gap-2 text-sm text-slate-700"><input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="h-4 w-4 rounded border-slate-300" /> Account active</label>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button onClick={save} loading={saving}>Save</Button>
      </div>
    </Modal>
  );
}

function WalletModal({ target, onClose, onDone }: { target: User | null; onClose: () => void; onDone: () => void }) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newBalance, setNewBalance] = useState<number | null>(null); // rupees, after a successful credit
  useEffect(() => { if (target) { setAmount(''); setReason(''); setError(null); setNewBalance(null); } }, [target]);

  const save = async () => {
    if (!target) return;
    const amt = Number(amount);
    if (!amt || amt <= 0) { setError('Enter an amount greater than zero.'); return; }
    if (reason.trim().length < 3) { setError('Please provide a reason for this adjustment.'); return; }
    setSaving(true); setError(null);
    try {
      const txn = await usersApi.adjustWallet(target.id, amt, 'credit', reason.trim());
      // Show the resulting balance straight from the server so the credit is clearly confirmed.
      setNewBalance(typeof txn?.balanceAfter === 'number' ? txn.balanceAfter / 100 : null);
      refreshWallet(); // if the admin topped up their own wallet, refresh the header too
    } catch (e) { setError(normaliseError(e).message); } finally { setSaving(false); }
  };

  return (
    <Modal open={!!target} onClose={onClose} title={`Top up wallet — ${target?.name ?? ''}`}>
      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
      {newBalance !== null ? (
        <div>
          <Alert tone="success">Wallet credited successfully. New balance: <span className="font-bold">₹{newBalance.toFixed(2)}</span></Alert>
          <div className="mt-4 flex justify-end">
            <Button onClick={() => onDone()}>Done</Button>
          </div>
        </div>
      ) : (
        <>
          <FormField label="Amount to credit (₹)" htmlFor="w-amt" required><Input id="w-amt" type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></FormField>
          <FormField label="Reason" htmlFor="w-reason" required hint="Recorded in the audit trail."><TextArea id="w-reason" rows={2} value={reason} onChange={(e) => setReason(e.target.value)} /></FormField>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={save} loading={saving}>Credit Wallet</Button>
          </div>
        </>
      )}
    </Modal>
  );
}


function ResetLinkModal({ target, onClose }: { target: User | null; onClose: () => void }) {
  const [link, setLink] = useState('');
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!target) return;
    setLink(''); setExpiresAt(null); setError(null); setCopied(false); setLoading(true);
    usersApi
      .resetLink(target.id)
      .then((r) => { setLink(`${window.location.origin}/reset-password?token=${r.token}`); setExpiresAt(r.expiresAt); })
      .catch((e) => setError(normaliseError(e).message))
      .finally(() => setLoading(false));
  }, [target]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2500); } catch { /* clipboard blocked */ }
  };

  return (
    <Modal open={!!target} onClose={onClose} title={`Password reset link — ${target?.name ?? ''}`}>
      {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
      {loading ? (
        <p className="py-6 text-center text-sm text-slate-500">Generating link…</p>
      ) : link ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Share this one-time link with <span className="font-medium text-slate-800">{target?.email}</span>. They can open it to set a new password — you never see it.</p>
          <div className="flex gap-2">
            <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} className="flex-1 font-mono text-xs" />
            <Button type="button" onClick={copy}>{copied ? <><Check className="h-4 w-4" /> Copied</> : <><Copy className="h-4 w-4" /> Copy</>}</Button>
          </div>
          {expiresAt && <p className="text-xs text-slate-500">Expires at {new Date(expiresAt).toLocaleString()} and can be used once.</p>}
        </div>
      ) : null}
      <div className="mt-6 flex justify-end"><Button type="button" variant="ghost" onClick={onClose}>Close</Button></div>
    </Modal>
  );
}

function ServicesTab() {
  const SERVICES: { key: string; label: string; desc: string }[] = [
    { key: 'vehicle', label: 'Vehicle Insurance', desc: 'Let operators create vehicle insurance applications.' },
    { key: 'trailer', label: 'Usha Tailoring Certificate', desc: 'Let operators apply for Usha tailoring certificates.' },
    { key: 'loan', label: 'Loan', desc: 'Let operators submit loan applications.' },
  ];
  const [enabled, setEnabled] = useState<Record<string, boolean> | null>(null);
  const [charges, setCharges] = useState<Record<string, string>>({}); // rupees as strings for the inputs
  const [idPrefix, setIdPrefix] = useState('operator');
  const [idPadding, setIdPadding] = useState(3);
  const [idNext, setIdNext] = useState(1);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    serviceSettingsApi
      .get()
      .then((r) => {
        setEnabled(r.enabledServices);
        // paise → rupees for display
        const rupees: Record<string, string> = {};
        Object.entries(r.serviceCharges ?? {}).forEach(([k, v]) => { rupees[k] = (Number(v) / 100).toString(); });
        setCharges(rupees);
        if (r.loginIdFormat) { setIdPrefix(r.loginIdFormat.prefix); setIdPadding(r.loginIdFormat.padding); setIdNext(r.loginIdFormat.next); }
      })
      .catch((e) => setError(normaliseError(e).message));
  }, []);

  // Live preview of the next auto-generated operator login ID.
  const pad = Math.min(8, Math.max(1, Number(idPadding) || 3));
  const previewId = (n: number) => `${(idPrefix || 'operator').toLowerCase()}${String(n).padStart(pad, '0')}`;

  const save = async () => {
    if (!enabled) return;
    setSaving(true); setError(null);
    try {
      // rupees → paise
      const serviceCharges: Record<string, number> = {};
      Object.entries(charges).forEach(([k, v]) => { serviceCharges[k] = Math.max(0, Math.round((Number(v) || 0) * 100)); });
      const res = await serviceSettingsApi.update({ enabledServices: enabled, serviceCharges, loginIdFormat: { prefix: idPrefix, padding: pad } });
      if (res.loginIdFormat) { setIdPrefix(res.loginIdFormat.prefix); setIdPadding(res.loginIdFormat.padding); setIdNext(res.loginIdFormat.next); }
      setToast('Settings updated.'); setTimeout(() => setToast(null), 4000);
    } catch (e) { setError(normaliseError(e).message); } finally { setSaving(false); }
  };

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!enabled) return <FullPageLoader label="Loading services…" />;

  return (
    <div className="max-w-2xl space-y-5">
      {toast && <Alert tone="success">{toast}</Alert>}

      <Card>
        <h2 className="mb-1 text-sm font-bold text-slate-700">Services &amp; charges</h2>
        <p className="mb-4 text-xs text-slate-500">Turn a service on to let operators create that application type, and set the fee (₹) deducted from the operator's wallet on each submission. Set 0 for free. Admins are never charged.</p>
        <div className="space-y-2">
          {SERVICES.map((svc) => (
            <div key={svc.key} className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
              <div className="min-w-0">
                <div className="text-sm font-medium text-slate-800">{svc.label}</div>
                <div className="text-xs text-slate-500">{svc.desc}</div>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <div className="flex items-center gap-1">
                  <span className="text-sm text-slate-500">₹</span>
                  <Input
                    type="number"
                    min={0}
                    value={charges[svc.key] ?? '0'}
                    onChange={(e) => setCharges((p) => ({ ...p, [svc.key]: e.target.value }))}
                    className="w-24"
                  />
                </div>
                <input
                  type="checkbox"
                  checked={!!enabled[svc.key]}
                  onChange={(e) => setEnabled((p) => ({ ...(p ?? {}), [svc.key]: e.target.checked }))}
                  className="h-5 w-5 rounded border-slate-300"
                  title="Enable this service"
                />
              </div>
            </div>
          ))}
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 px-4 py-3">
            <div className="min-w-0">
              <div className="text-sm font-medium text-slate-800">FID Card download</div>
              <div className="text-xs text-slate-500">Price of each FID card downloaded / printed from FID Card Maker.</div>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="flex items-center gap-1">
                <span className="text-sm text-slate-500">₹</span>
                <Input
                  type="number"
                  min={0}
                  value={charges.fid ?? '5'}
                  onChange={(e) => setCharges((p) => ({ ...p, fid: e.target.value }))}
                  className="w-24"
                />
              </div>
              <span className="h-5 w-5" aria-hidden />
            </div>
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="mb-1 text-sm font-bold text-slate-700">Operator login ID format</h2>
        <p className="mb-4 text-xs text-slate-500">Set the format for login IDs. Each new operator is automatically given the next ID in this format (you can still override it manually when creating or editing a user).</p>
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Prefix</label>
            <Input value={idPrefix} onChange={(e) => setIdPrefix(e.target.value)} placeholder="operator" className="w-48" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Number of digits</label>
            <Input type="number" min={1} max={8} value={idPadding} onChange={(e) => setIdPadding(Number(e.target.value))} className="w-28" />
          </div>
          <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-2">
            <div className="text-xs text-slate-500">Next ID will be</div>
            <div className="font-mono text-sm font-semibold text-brand-700">{previewId(idNext)}</div>
            <div className="mt-0.5 text-[11px] text-slate-400">then {previewId(idNext + 1)}, {previewId(idNext + 2)}…</div>
          </div>
        </div>
      </Card>

      <div><Button onClick={save} loading={saving}>Save</Button></div>
    </div>
  );
}

function AuditTab() {
  const [items, setItems] = useState<AuditEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    auditApi.list({ limit: 50 }).then((r) => setItems(r.items)).catch((e) => setError(normaliseError(e).message));
  }, []);

  const actorName = (a: AuditEntry) => (typeof a.actor === 'object' && a.actor ? a.actor.name : a.actorName || 'System');

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!items) return <FullPageLoader label="Loading audit log…" />;
  if (items.length === 0) return <EmptyState title="No audit entries yet" description="Sensitive actions (user changes, payment approvals, wallet adjustments) will appear here." />;

  return (
    <Card className="overflow-hidden p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-semibold">When</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Target</th>
              <th className="px-4 py-3 font-semibold">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {items.map((a) => (
              <tr key={a._id} className="hover:bg-slate-50">
                <td className="px-4 py-3 text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-slate-700">{actorName(a)}</td>
                <td className="px-4 py-3"><Badge tone="slate">{a.action}</Badge></td>
                <td className="px-4 py-3 text-xs text-slate-500">{a.targetType ? `${a.targetType}` : '—'}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{a.meta ? JSON.stringify(a.meta) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
