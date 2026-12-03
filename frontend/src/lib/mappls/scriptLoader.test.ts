import { describe, expect, it } from 'bun:test';
import nextConfig from '../../../next.config';
import {
  MAPPLS_REFERRER_POLICY,
  createMapplsScriptElement,
  ensureMapplsScriptReferrerPolicy,
} from './scriptLoader';

describe('Mappls scriptLoader & Referrer-Policy enforcement', () => {
  it('defines MAPPLS_REFERRER_POLICY as strict-origin-when-cross-origin', () => {
    expect(MAPPLS_REFERRER_POLICY).toBe('strict-origin-when-cross-origin');
  });

  it('createMapplsScriptElement sets id, src, async=true, and strict-origin-when-cross-origin referrerPolicy', () => {
    const createdElements: Array<Record<string, unknown>> = [];
    const docStub = {
      createElement(tagName: string) {
        expect(tagName).toBe('script');
        const el = {
          tagName: 'SCRIPT',
          id: '',
          src: '',
          async: false,
          referrerPolicy: '',
        };
        createdElements.push(el);
        return el as unknown as HTMLScriptElement;
      },
    };

    const script = createMapplsScriptElement(docStub, {
      id: 'mappls-sdk-web-v3',
      src: 'https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=test-key',
    });

    expect(createdElements.length).toBe(1);
    expect(script.id).toBe('mappls-sdk-web-v3');
    expect(script.src).toBe(
      'https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=test-key'
    );
    expect(script.async).toBe(true);
    expect(script.referrerPolicy).toBe('strict-origin-when-cross-origin');
  });

  it('ensureMapplsScriptReferrerPolicy upgrades existing unset or weakened script referrerPolicy', () => {
    const existingUnset = { referrerPolicy: '' };
    const updatedUnset = ensureMapplsScriptReferrerPolicy(existingUnset);
    expect(updatedUnset).toBe(existingUnset);
    expect(existingUnset.referrerPolicy).toBe('strict-origin-when-cross-origin');

    const existingWeak = { referrerPolicy: 'no-referrer' };
    ensureMapplsScriptReferrerPolicy(existingWeak);
    expect(existingWeak.referrerPolicy).toBe('strict-origin-when-cross-origin');
  });

  it('next.config.ts headers() sends Referrer-Policy: strict-origin-when-cross-origin on /(.*)', async () => {
    const headerRules = await nextConfig.headers?.();
    expect(Array.isArray(headerRules)).toBe(true);

    const rootRule = headerRules?.find((rule) => rule.source === '/(.*)');
    expect(rootRule).toBeDefined();

    const referrerHeader = rootRule?.headers.find(
      (header) => header.key === 'Referrer-Policy'
    );
    expect(referrerHeader).toEqual({
      key: 'Referrer-Policy',
      value: 'strict-origin-when-cross-origin',
    });

    const disallowedPolicies = [
      'no-referrer',
      'same-origin',
      'no-referrer-when-downgrade',
    ];
    expect(disallowedPolicies).not.toContain(referrerHeader?.value ?? '');
  });
});
