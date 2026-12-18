import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CheckCircle2, ArrowLeft, Upload, RefreshCw } from 'lucide-react';
import logo from '../../assets/logo';
import { resubmitSchema, type ResubmitForm } from '../../schemas';
import { resubmitRegistration } from '../../services/auth.service';
import { fileToDataUrl } from '../../services/payments.service';
import { normaliseError } from '../../lib/api';
import type { FieldError } from '../../types';
import { FormField } from '../../components/common/FormField';
import { Input } from '../../components/common/Input';
import { Button } from '../../components/common/Button';
import { Alert } from '../../components/common/Alert';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';

/**
 * Lets a rejected applicant correct their details and resubmit for review.
 * No additional payment is taken — the original registration payment is reused.
 */
export function ResubmitRegistrationPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const prefillEmail = (location.state as { email?: string } | null)?.email ?? '';
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [proof, setProof] = useState<string | undefined>();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResubmitForm>({ resolver: zodResolver(resubmitSchema), defaultValues: { email: prefillEmail } });

  const onProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) {
      setFormError('Payment screenshot must be a JPG, JPEG, PNG or WEBP image.');
      return;
    }
    setProof(await fileToDataUrl(file));
  };

  const onSubmit = async (values: ResubmitForm) => {
    setFormError(null);
    try {
      await resubmitRegistration({
        email: values.email,
        password: values.password,
        name: values.name,
        mobile: values.mobile,
        paymentUtr: values.paymentUtr?.trim() || undefined,
        paymentAmountRupees: values.paymentAmountRupees ? Number(values.paymentAmountRupees) : undefined,
        paymentProof: proof,
      });
      setSubmitted(true);
    } catch (e) {
      const err = normaliseError(e);
      err.fields?.forEach((fe: FieldError) => setError(fe.field as keyof ResubmitForm, { message: fe.message }));
      setFormError(err.message);
    }
  };

  return (
    <div className="relative flex min-h-full items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-gold-100 p-4"><div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden"><div className="absolute -left-10 top-8 h-72 w-72 rounded-full bg-brand-300/50 blur-3xl" /><div className="absolute right-0 top-1/4 h-80 w-80 rounded-full bg-gold-300/50 blur-3xl" /><div className="absolute bottom-0 left-1/3 h-72 w-96 rounded-full bg-sky-300/40 blur-3xl" /></div>
      <div className="w-full max-w-md rounded-3xl border border-white/60 bg-white/70 p-8 shadow-2xl shadow-slate-900/10 ring-1 ring-black/5 backdrop-blur-2xl">
        <div className="mb-4 flex items-center justify-between">
          <Link to="/login" className="inline-flex items-center gap-1 text-xs font-medium text-slate-400 hover:text-slate-600">
            <ArrowLeft className="h-3 w-3" /> Back to sign in
          </Link>
          <LanguageSwitcher />
        </div>

        {submitted ? (
          <div className="py-6 text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-brand-100 text-brand-600">
              <CheckCircle2 className="h-7 w-7" />
            </span>
            <h1 className="text-lg font-bold text-slate-800">Registration resubmitted</h1>
            <p className="mt-2 text-sm text-slate-500">
              Your updated details have been sent for review. <strong>No additional payment was required.</strong> You will be able to sign in once an administrator approves your account.
            </p>
            <Button className="mt-5 w-full" onClick={() => navigate('/login')}>Go to sign in</Button>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-col items-center text-center">
              <img src={logo} alt="Digital Karnataka" className="mb-4 h-16 w-auto" />
              <h1 className="text-xl font-bold text-slate-800">Edit &amp; resubmit registration</h1>
              <p className="mt-1 text-sm text-slate-500">
                Your registration was not approved. Correct your details below and submit again — you won&apos;t be charged again.
              </p>
            </div>

            <div className="mb-4">
              <Alert tone="info">Sign in with the email &amp; password you registered with, update what needs fixing, and resubmit.</Alert>
            </div>

            {formError && <div className="mb-4"><Alert tone="error">{formError}</Alert></div>}

            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <FormField label="Registered email" htmlFor="rs-email" required error={errors.email?.message}>
                <Input id="rs-email" type="email" autoComplete="email" hasError={!!errors.email} {...register('email')} />
              </FormField>
              <FormField label="Password" htmlFor="rs-pass" required error={errors.password?.message} hint="The password you set when registering.">
                <Input id="rs-pass" type="password" autoComplete="current-password" hasError={!!errors.password} {...register('password')} />
              </FormField>

              <div className="my-3 border-t border-slate-100" />

              <FormField label="Full name" htmlFor="rs-name" required error={errors.name?.message}>
                <Input id="rs-name" hasError={!!errors.name} placeholder="e.g. Basavaraj Patil" {...register('name')} />
              </FormField>
              <FormField label="Mobile" htmlFor="rs-mobile" required error={errors.mobile?.message}>
                <Input id="rs-mobile" inputMode="numeric" maxLength={10} hasError={!!errors.mobile} placeholder="10-digit mobile" {...register('mobile')} />
              </FormField>

              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <h3 className="mb-1 text-sm font-semibold text-slate-700">Payment (optional)</h3>
                <p className="mb-3 text-xs text-slate-500">
                  Your original payment is kept — leave these blank. Only fill them in if your registration was rejected because of a wrong payment reference.
                </p>
                <div className="grid gap-x-4 sm:grid-cols-2">
                  <FormField label="Corrected UTR" htmlFor="rs-utr" error={errors.paymentUtr?.message}>
                    <Input id="rs-utr" hasError={!!errors.paymentUtr} placeholder="e.g. 4567XXXX1234" {...register('paymentUtr')} />
                  </FormField>
                  <FormField label="Amount Paid (₹)" htmlFor="rs-amt">
                    <Input id="rs-amt" type="number" placeholder="e.g. 100" {...register('paymentAmountRupees')} />
                  </FormField>
                </div>
                <FormField label="New payment screenshot (optional)" htmlFor="rs-proof">
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50">
                    <Upload className="h-4 w-4" /> {proof ? 'Screenshot attached' : 'Upload screenshot'}
                    <input id="rs-proof" type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={onProof} />
                  </label>
                </FormField>
              </div>

              <Button type="submit" className="mt-3 w-full" loading={isSubmitting}>
                <RefreshCw className="h-4 w-4" /> Resubmit for review
              </Button>
            </form>

            <p className="mt-6 text-center text-xs text-slate-400">
              Remembered it was approved?{' '}
              <Link to="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
