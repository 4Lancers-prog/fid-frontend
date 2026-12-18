import { Link } from 'react-router-dom';
import { IdCard, Car, Truck, Landmark, ScanLine, ArrowRight, LogIn, UserPlus, ShieldCheck, Clock, Languages } from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/common/Button';
import { LanguageSwitcher } from '../../components/common/LanguageSwitcher';
import { useT } from '../../i18n';
import logo from '../../assets/logo';

const services = [
  { icon: IdCard, titleKey: 'home.svc.fid.t', descKey: 'home.svc.fid.d', grad: 'from-sky-500 to-blue-600' },
  { icon: Car, titleKey: 'home.svc.vehicle.t', descKey: 'home.svc.vehicle.d', grad: 'from-indigo-500 to-violet-600' },
  { icon: Truck, titleKey: 'home.svc.trailer.t', descKey: 'home.svc.trailer.d', grad: 'from-amber-500 to-orange-600' },
  { icon: Landmark, titleKey: 'home.svc.loan.t', descKey: 'home.svc.loan.d', grad: 'from-emerald-500 to-teal-600' },
  { icon: ScanLine, titleKey: 'home.svc.doc.t', descKey: 'home.svc.doc.d', grad: 'from-rose-500 to-pink-600' },
] as const;

export function HomePage() {
  const status = useAuthStore((s) => s.status);
  const t = useT();
  const isAuthed = status === 'authenticated';

  return (
    <div className="min-h-full bg-slate-50">
      {/* Government stripe */}
      <div className="h-1.5 bg-gradient-to-r from-gold-400 via-flag-red to-gold-400" />

      {/* Top bar */}
      <header className="sticky top-0 z-20 bg-brand-600 shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3 lg:px-8">
          <Link to="/" className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 shadow-sm">
            <img src={logo} alt="Digital Karnataka" className="h-10 w-auto" />
          </Link>
          <div className="flex items-center gap-2">
            <LanguageSwitcher />
            {isAuthed ? (
              <Link to="/dashboard"><Button>{t('home.cta.dashboard')} <ArrowRight className="h-4 w-4" /></Button></Link>
            ) : (
              <>
                <Link to="/login" className="hidden sm:block"><Button variant="ghost" className="!text-white hover:!bg-white/15"><LogIn className="h-4 w-4" /> {t('common.signIn')}</Button></Link>
                <Link to="/register"><Button className="bg-gold-400 !text-slate-900 hover:brightness-105"><UserPlus className="h-4 w-4" /> {t('common.register')}</Button></Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-6xl px-5 pt-8 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-700 via-brand-600 to-flag-dark px-8 py-10 text-white shadow-xl lg:px-12 lg:py-14">
          <span className="pointer-events-none absolute -right-20 -top-28 h-72 w-72 rounded-full bg-gold-400/15" />
          <span className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-white/10" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.25fr_.75fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-gold-300">
                <span className="h-2 w-2 rounded-full bg-emerald-400" /> {t('home.services.heading')}
              </span>
              <h1 className="mt-3 text-3xl font-extrabold leading-tight sm:text-4xl lg:text-5xl">
                {t('home.hero.title1')} <span className="text-gold-300">{t('home.hero.title2')}</span>
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-blue-50 sm:text-base">{t('home.hero.subtitle')}</p>
              {!isAuthed && (
                <div className="mt-6 flex flex-wrap gap-3">
                  <Link to="/register"><Button className="bg-gold-400 !text-slate-900 hover:brightness-105 px-6">{t('home.hero.create')} <ArrowRight className="h-4 w-4" /></Button></Link>
                  <Link to="/login"><Button variant="ghost" className="!text-white ring-1 ring-white/30 hover:!bg-white/15 px-6"><LogIn className="h-4 w-4" /> {t('home.hero.have')}</Button></Link>
                </div>
              )}
              <div className="mt-6 flex flex-wrap gap-5 text-xs font-semibold text-blue-50">
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-4 w-4 text-emerald-300" /> ಸುರಕ್ಷಿತ</span>
                <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4 text-gold-300" /> ವೇಗದ ಸೇವೆ</span>
                <span className="inline-flex items-center gap-1.5"><Languages className="h-4 w-4 text-blue-200" /> ಕನ್ನಡ ಬೆಂಬಲ</span>
              </div>
            </div>
            <div className="hidden justify-center lg:flex">
              <img src={logo} alt="Digital Karnataka" className="w-72 drop-shadow-2xl" />
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-xs text-slate-500">{t('home.hero.note')}</p>
      </section>

      {/* Services */}
      <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 lg:px-8">
        <h2 className="mb-6 text-center text-sm font-bold uppercase tracking-wide text-slate-500">{t('home.services.heading')}</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((s) => (
            <div key={s.titleKey} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1.5 hover:shadow-xl">
              <div className={`h-1.5 w-full bg-gradient-to-r ${s.grad}`} />
              <span aria-hidden className={`pointer-events-none absolute -right-8 -top-2 h-24 w-24 rounded-full bg-gradient-to-br ${s.grad} opacity-10 blur-2xl transition-opacity duration-200 group-hover:opacity-25`} />
              <div className="relative p-5">
                <span className={`mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${s.grad} text-white shadow-md transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105`}>
                  <s.icon className="h-6 w-6" />
                </span>
                <h3 className="text-base font-bold text-slate-800">{t(s.titleKey)}</h3>
                <p className="mt-1 text-sm text-slate-500">{t(s.descKey)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white px-5 py-6 text-center text-xs text-slate-400">
        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link to="/login" className="hover:text-brand-600">{t('common.signIn')}</Link>
          <Link to="/register" className="hover:text-brand-600">{t('common.register')}</Link>
          <Link to="/admin/login" className="inline-flex items-center gap-1 hover:text-brand-600">
            <ShieldCheck className="h-3 w-3" /> {t('home.footer.admin')}
          </Link>
        </div>
        <p className="mt-3">{t('home.footer.disclaimer')}</p>
      </footer>
    </div>
  );
}
