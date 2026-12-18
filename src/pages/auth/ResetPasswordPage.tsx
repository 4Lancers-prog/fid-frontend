import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import logo from '../../assets/logo';
import { resetPasswordWithToken } from '../../services/auth.service';
import { normaliseError } from '../../lib/api';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  const validate = (): string | null => {
    if (password.length < 8) return 'Password must be at least 8 characters long.';
    if (!/[A-Za-z]/.test(password)) return 'Password must contain at least one letter.';
    if (!/\d/.test(password)) return 'Password must contain at least one number.';
    if (password !== confirm) return 'The two passwords do not match.';
    return null;
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const v = validate();
    if (v) { setFieldError(v); return; }
    setFieldError(null);
    setSaving(true);
    try {
      await resetPasswordWithToken(token, password);
      setDone(true);
    } catch (err) {
      setError(normaliseError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-gold-100 p-4"><div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-10 top-8 h-72 w-72 rounded-full bg-brand-300/50 blur-3xl" /><div className="absolute right-0 top-1/4 h-80 w-80 rounded-full bg-gold-300/50 blur-3xl" /><div className="absolute bottom-0 left-1/3 h-72 w-96 rounded-full bg-sky-300/40 blur-3xl" /></div>
      <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white/70 p-8 shadow-2xl shadow-slate-900/10 ring-1 ring-black/5 backdrop-blur-2xl">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logo} alt="Digital Karnataka" className="mb-4 h-16 w-auto" />
          <h1 className="text-xl font-bold text-slate-800">Reset your password</h1>
          <p className="mt-1 text-sm text-slate-500">Choose a new password for your account.</p>
        </div>

        {!token ? (
          <Alert tone="error">This reset link is missing its token. Please ask the administrator for a new link.</Alert>
        ) : done ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle2 className="h-12 w-12 text-green-500" />
            <p className="text-sm text-slate-600">Your password has been reset. You can now sign in with your new password.</p>
            <Link to="/login" className="w-full"><Button className="w-full">Go to sign in</Button></Link>
          </div>
        ) : (
          <form onSubmit={onSubmit} noValidate>
            {error && <div className="mb-4"><Alert tone="error">{error}</Alert></div>}
            <FormField label="New password" htmlFor="rp-pass" required error={fieldError ?? undefined} hint="At least 8 characters with a letter and a number.">
              <Input id="rp-pass" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            </FormField>
            <FormField label="Confirm new password" htmlFor="rp-confirm" required>
              <Input id="rp-confirm" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </FormField>
            <Button type="submit" className="w-full" loading={saving}>Set new password</Button>
            <p className="mt-4 text-center text-sm text-slate-500">
              <Link to="/login" className="font-medium text-brand-600 hover:underline">Back to sign in</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
