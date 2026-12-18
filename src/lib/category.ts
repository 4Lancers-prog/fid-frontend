// Shared helpers for grouping admin-created application types into service "hubs".
import type { ApplicationType } from '../services/applicationTypes.service';

/** The three fixed service sections, always shown. Services inside come from admin-created types. */
export const FIXED_HUBS: { slug: string; name: string }[] = [
  { slug: 'financial-services', name: 'Financial Services' },
  { slug: 'rto-services', name: 'RTO Services' },
  { slug: 'pan-card-services', name: 'PAN Card Services' },
];

/** Turn a category name into a URL-safe slug, e.g. "Financial Services" -> "financial-services". */
export function categorySlug(name: string): string {
  return name.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

export interface ServiceHub {
  slug: string;
  name: string;
  types: ApplicationType[];
}

/**
 * Split application types into named hubs (those with a category) and
 * uncategorised ones (shown as standalone items). Only the types passed in
 * are considered — callers pass the enabled list for operators.
 */
export function groupByCategory(types: ApplicationType[]): { hubs: ServiceHub[]; uncategorised: ApplicationType[] } {
  const map = new Map<string, ServiceHub>();
  const uncategorised: ApplicationType[] = [];
  for (const t of types) {
    const cat = (t.category ?? '').trim();
    if (!cat) { uncategorised.push(t); continue; }
    const slug = categorySlug(cat);
    if (!map.has(slug)) map.set(slug, { slug, name: cat, types: [] });
    map.get(slug)!.types.push(t);
  }
  return { hubs: Array.from(map.values()), uncategorised };
}
