import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Landmark, Car, CreditCard, Layers, FolderOpen, type LucideIcon } from 'lucide-react';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { FIXED_HUBS, categorySlug } from '../../lib/category';
import { normaliseError } from '../../lib/api';
import { Alert } from '../../components/common/Alert';
import { FullPageLoader } from '../../components/common/Spinner';
import { SubmissionsPanel } from './ApplicationTypesTab';

function hubIcon(name: string): LucideIcon {
  const n = name.toLowerCase();
  if (n.includes('financ') || n.includes('loan') || n.includes('bank') || n.includes('insur')) return Landmark;
  if (n.includes('rto') || n.includes('vehicle') || n.includes('transport') || n.includes('driv')) return Car;
  if (n.includes('pan') || n.includes('card') || n.includes('tax')) return CreditCard;
  return Layers;
}

/** Admin section page: a toggle to switch between the section's sub-services, applications shown below. */
export function AdminServiceReviewPage() {
  const { category = '' } = useParams();
  const [types, setTypes] = useState<ApplicationType[] | null>(null);
  const [selected, setSelected] = useState('');
  const [error, setError] = useState<string | null>(null);

  const sectionName = FIXED_HUBS.find((h) => h.slug === category)?.name
    ?? category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  const Icon = hubIcon(sectionName);

  useEffect(() => {
    applicationTypesApi.list()
      .then((list) => {
        setTypes(list);
        const subs = list.filter((t) => t.category && categorySlug(t.category) === category);
        setSelected(subs[0]?.slug ?? '');
      })
      .catch((e) => setError(normaliseError(e).message));
  }, [category]);

  if (error) return <Alert tone="error">{error}</Alert>;
  if (!types) return <FullPageLoader label="Loading section…" />;

  const subServices = types.filter((t) => t.category && categorySlug(t.category) === category);

  return (
    <div>
      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30">
          <Icon className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{sectionName}</h1>
          <p className="text-sm text-slate-500">Pick a service to review its applications — approve, reject or issue certificates.</p>
        </div>
      </div>

      {subServices.length === 0 ? (
        <div className="rounded-2xl border border-white/60 bg-white/65 p-10 text-center shadow-lg shadow-slate-900/5 ring-1 ring-black/5 backdrop-blur-xl">
          <FolderOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="text-sm font-medium text-slate-600">No services in this section yet</p>
          <p className="mt-1 text-xs text-slate-400">Add one in Applications → Application types with this section.</p>
        </div>
      ) : (
        <>
          {/* Sub-service toggle */}
          <div className="mb-4 inline-flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
            {subServices.map((t) => (
              <button
                key={t.id}
                onClick={() => setSelected(t.slug)}
                className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
                  selected === t.slug ? 'bg-white text-brand-700 shadow-sm' : 'text-slate-600 hover:text-slate-800'
                }`}
              >
                {t.name}
              </button>
            ))}
          </div>

          {selected && <SubmissionsPanel key={selected} initialTypeSlug={selected} lockType lockSection />}
        </>
      )}
    </div>
  );
}
