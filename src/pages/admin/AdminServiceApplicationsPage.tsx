import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, FileText } from 'lucide-react';
import { applicationTypesApi, ApplicationType } from '../../services/applicationTypes.service';
import { FIXED_HUBS } from '../../lib/category';
import { SubmissionsPanel } from './ApplicationTypesTab';

/** Admin review page scoped to one sub-service: view, approve/reject, upload certificate. */
export function AdminServiceApplicationsPage() {
  const { category = '', slug = '' } = useParams();
  const [type, setType] = useState<ApplicationType | null>(null);

  useEffect(() => {
    applicationTypesApi.list().then((list) => setType(list.find((t) => t.slug === slug) ?? null)).catch(() => setType(null));
  }, [slug]);

  const sectionName = FIXED_HUBS.find((h) => h.slug === category)?.name
    ?? category.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <div>
      <Link to={`/admin/services/${category}`} className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
        <ArrowLeft className="h-4 w-4" /> {sectionName}
      </Link>

      <div className="mb-6 flex items-center gap-4">
        <div className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-lg shadow-brand-600/30">
          <FileText className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{type?.name ?? slug.replace(/-/g, ' ')}</h1>
          <p className="text-sm text-slate-500">Applications for this service — view, approve or reject, and issue certificates.</p>
        </div>
      </div>

      <SubmissionsPanel initialTypeSlug={slug} lockType lockSection />
    </div>
  );
}
