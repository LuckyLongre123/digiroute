export type LegalRoutePath = '/privacy' | '/terms';

export interface LegalTabItem {
  href: LegalRoutePath;
  label: string;
}

export interface LegalRouteMeta {
  path: LegalRoutePath;
  title: string;
  subtitle: string;
  lastUpdated: string;
  lastUpdatedIso: string;
  effectiveNote: string;
}

export const LEGAL_TABS: readonly LegalTabItem[] = [
  { href: '/privacy', label: 'Privacy Policy' },
  { href: '/terms', label: 'Terms of Service' },
];

export const LEGAL_ROUTE_META: Record<LegalRoutePath, LegalRouteMeta> = {
  '/privacy': {
    path: '/privacy',
    title: 'Privacy Policy',
    subtitle:
      'How DigiRoute collects, protects, and deletes spatial micro-address and doorway photo data.',
    lastUpdated: '1 December 2026',
    lastUpdatedIso: '2026-12-01',
    effectiveNote: 'Effective immediately for all DigiRoute services.',
  },
  '/terms': {
    path: '/terms',
    title: 'Terms of Service',
    subtitle:
      'Eligibility, doorway Visual Lock rules, link lifecycle, SOS disclaimers, and takedown policy.',
    lastUpdated: '1 December 2026',
    lastUpdatedIso: '2026-12-01',
    effectiveNote:
      'Effective immediately for all DigiRoute users and API consumers.',
  },
};

export function normalizeLegalPath(
  pathname: string | null | undefined
): LegalRoutePath {
  const cleaned = pathname?.replace(/\/+$/, '') || '/privacy';
  return cleaned === '/terms' ? '/terms' : '/privacy';
}

export function resolveLegalMeta(
  pathname: string | null | undefined
): LegalRouteMeta {
  return LEGAL_ROUTE_META[normalizeLegalPath(pathname)];
}
