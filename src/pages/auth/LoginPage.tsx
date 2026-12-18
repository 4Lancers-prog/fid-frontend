import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, Link } from 'react-router-dom';
import logo from '../../assets/logo';
import { loginSchema, type LoginForm } from '../../schemas';
import { useAuthStore } from '../../store/authStore';
import { normaliseError } from '../../lib/api';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';
import { useT } from '../../i18n';

export function LoginPage() {
  const navigate = useNavigate();
  const login = useAuthStore((s) => s.login);
  const status = useAuthStore((s) => s.status);
  const [formError, setFormError] = useState<{ tone: 'error' | 'warning'; message: string } | null>(null);
  const [rejectedEmail, setRejectedEmail] = useState<string | null>(null);
  const t = useT();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(loginSchema) });

  useEffect(() => {
    if (status === 'authenticated') navigate('/dashboard', { replace: true });
  }, [status, navigate]);

  const onSubmit = async (values: LoginForm) => {
    setFormError(null);
    setRejectedEmail(null);
    try {
      await login(values.identifier, values.password);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const e = normaliseError(err);
      if (e.code === 'PENDING_APPROVAL') {
        setFormError({ tone: 'warning', message: 'Your account is waiting for administrator approval. You will be able to sign in once it is approved.' });
      } else if (e.code === 'REGISTRATION_REJECTED') {
        setFormError({ tone: 'error', message: 'Your registration was not approved. You can edit your details and resubmit — no additional payment is needed.' });
        setRejectedEmail(values.identifier);
      } else {
        setFormError({ tone: 'error', message: e.message });
      }
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-gold-100 p-4"><div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-10 top-8 h-72 w-72 rounded-full bg-brand-300/50 blur-3xl" /><div className="absolute right-0 top-1/4 h-80 w-80 rounded-full bg-gold-300/50 blur-3xl" /><div className="absolute bottom-0 left-1/3 h-72 w-96 rounded-full bg-sky-300/40 blur-3xl" /></div>
      <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white/70 p-8 shadow-2xl shadow-slate-900/10 ring-1 ring-black/5 backdrop-blur-2xl">
        <div className="mb-4 flex justify-end"><LanguageSwitcher /></div>
        <div className="mb-6 flex flex-col items-center text-center">
          <img src={logo} alt="Digital Karnataka" className="mb-4 h-16 w-auto" />
          <h1 className="text-xl font-bold text-slate-800">{t('auth.login.title')}</h1>
          <p className="mt-1 text-sm text-slate-500">{t('auth.login.subtitle')}</p>
        </div>

        {formError && (
          <div className="mb-4">
            <Alert tone={formError.tone}>{formError.message}</Alert>
          </div>
        )}

        {rejectedEmail && (
          <button
            type="button"
            onClick={() => navigate('/resubmit', { state: { email: rejectedEmail.includes('@') ? rejectedEmail : '' } })}
            className="mb-4 w-full rounded-lg border border-brand-300 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 transition hover:bg-brand-100"
          >
            Edit &amp; resubmit my registration
          </button>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormField label="Email or Login ID" htmlFor="identifier" required error={errors.identifier?.message}>
            <Input id="identifier" type="text" autoComplete="username" hasError={!!errors.identifier} {...register('identifier')} />
          </FormField>

          <FormField label={t('common.password')} htmlFor="password" required error={errors.password?.message}>
            <Input id="password" type="password" autoComplete="current-password" hasError={!!errors.password} {...register('password')} />
          </FormField>

          <Button type="submit" className="mt-2 w-full" loading={isSubmitting}>
            {t('auth.login.cta')}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm">
          <Link to="/forgot-password" className="font-medium text-brand-600 hover:underline">
            Forgot password?
          </Link>
        </p>

        <p className="mt-6 text-center text-xs text-slate-400">
          {t('auth.login.provisioned')}
        </p>
        <p className="mt-2 text-center text-xs text-slate-400">
          <Link to="/admin/login" className="font-medium text-brand-600 hover:underline">
            {t('auth.login.adminLink')}
          </Link>
        </p>
      </div>
    </div>
  );
}
