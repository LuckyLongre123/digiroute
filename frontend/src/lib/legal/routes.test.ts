import { describe, expect, it } from 'bun:test';
import {
  LEGAL_ROUTE_META,
  LEGAL_TABS,
  normalizeLegalPath,
  resolveLegalMeta,
} from './routes';

describe('legal routes config', () => {
  it('exposes strictly two ordered legal tabs for Privacy Policy and Terms of Service', () => {
    expect(LEGAL_TABS.length).toBe(2);
    expect(LEGAL_TABS).toEqual([
      { href: '/privacy', label: 'Privacy Policy' },
      { href: '/terms', label: 'Terms of Service' },
    ]);
  });

  it('normalizes trailing slashes and defaults safely to /privacy for unknown or empty inputs', () => {
    expect(normalizeLegalPath('/privacy')).toBe('/privacy');
    expect(normalizeLegalPath('/privacy/')).toBe('/privacy');
    expect(normalizeLegalPath('/terms')).toBe('/terms');
    expect(normalizeLegalPath('/terms/')).toBe('/terms');
    expect(normalizeLegalPath('/terms///')).toBe('/terms');
    expect(normalizeLegalPath(null)).toBe('/privacy');
    expect(normalizeLegalPath(undefined)).toBe('/privacy');
    expect(normalizeLegalPath('')).toBe('/privacy');
    expect(normalizeLegalPath('/about')).toBe('/privacy');
    expect(normalizeLegalPath('/terms/subpath')).toBe('/privacy');
  });

  it('resolves metadata for /privacy and fallback inputs with exact timestamps and effective notes', () => {
    const privacyMeta = resolveLegalMeta('/privacy');
    expect(privacyMeta).toEqual(LEGAL_ROUTE_META['/privacy']);
    expect(privacyMeta.path).toBe('/privacy');
    expect(privacyMeta.title).toBe('Privacy Policy');
    expect(privacyMeta.lastUpdated).toBe('1 December 2026');
    expect(privacyMeta.lastUpdatedIso).toBe('2026-12-01');
    expect(privacyMeta.effectiveNote).toBe(
      'Effective immediately for all DigiRoute services.'
    );

    expect(resolveLegalMeta('/privacy/').title).toBe('Privacy Policy');
    expect(resolveLegalMeta(null)).toEqual(privacyMeta);
    expect(resolveLegalMeta('/unknown')).toEqual(privacyMeta);
  });

  it('resolves metadata for /terms and /terms/ with exact timestamps and effective notes', () => {
    const termsMeta = resolveLegalMeta('/terms');
    expect(termsMeta).toEqual(LEGAL_ROUTE_META['/terms']);
    expect(termsMeta.path).toBe('/terms');
    expect(termsMeta.title).toBe('Terms of Service');
    expect(termsMeta.lastUpdated).toBe('1 December 2026');
    expect(termsMeta.lastUpdatedIso).toBe('2026-12-01');
    expect(termsMeta.effectiveNote).toBe(
      'Effective immediately for all DigiRoute users and API consumers.'
    );

    expect(resolveLegalMeta('/terms/')).toEqual(termsMeta);
  });
});
