import { describe, it, expect } from 'bun:test';
import { sanitizeUserAgent, parseUserAgentDevice } from './device';

describe('sanitizeUserAgent', () => {
  it('returns null for null, undefined, empty, or whitespace-only inputs', () => {
    expect(sanitizeUserAgent(null)).toBeNull();
    expect(sanitizeUserAgent(undefined)).toBeNull();
    expect(sanitizeUserAgent('')).toBeNull();
    expect(sanitizeUserAgent('   \t\n  ')).toBeNull();
  });

  it('trims leading/trailing whitespace and caps length at 500 chars', () => {
    expect(sanitizeUserAgent('  Mozilla/5.0  ')).toBe('Mozilla/5.0');
    const longUa = 'A'.repeat(650);
    const sanitized = sanitizeUserAgent(`   ${longUa}   `);
    expect(sanitized).toBe('A'.repeat(500));
    expect(sanitized?.length).toBe(500);
  });
});

describe('parseUserAgentDevice', () => {
  it('returns null for null, undefined, empty, or whitespace-only inputs', () => {
    expect(parseUserAgentDevice(null)).toBeNull();
    expect(parseUserAgentDevice(undefined)).toBeNull();
    expect(parseUserAgentDevice('')).toBeNull();
    expect(parseUserAgentDevice('   ')).toBeNull();
  });

  it('detects Android Chrome before Linux', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';
    expect(parseUserAgentDevice(ua)).toBe('Android • Chrome');
  });

  it('detects Android Samsung Internet before Chrome', () => {
    const ua =
      'Mozilla/5.0 (Linux; Android 13; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36';
    expect(parseUserAgentDevice(ua)).toBe('Android • Samsung Internet');
  });

  it('detects iOS Safari before macOS', () => {
    const ua =
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
    expect(parseUserAgentDevice(ua)).toBe('iOS • Safari');
  });

  it('detects iOS Chrome (CriOS) and iPadOS', () => {
    const ua =
      'Mozilla/5.0 (iPad; CPU OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/125.0.6422.80 Mobile/15E148 Safari/604.1';
    expect(parseUserAgentDevice(ua)).toBe('iOS • Chrome');
  });

  it('detects Windows Edge before Chrome', () => {
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0';
    expect(parseUserAgentDevice(ua)).toBe('Windows • Edge');
  });

  it('detects Windows Opera before Chrome', () => {
    const ua =
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36 OPR/111.0.0.0';
    expect(parseUserAgentDevice(ua)).toBe('Windows • Opera');
  });

  it('detects macOS Firefox', () => {
    const ua =
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:127.0) Gecko/20100101 Firefox/127.0';
    expect(parseUserAgentDevice(ua)).toBe('macOS • Firefox');
  });

  it('detects ChromeOS and Linux browsers', () => {
    const crosUa =
      'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
    expect(parseUserAgentDevice(crosUa)).toBe('ChromeOS • Chrome');

    const linuxUa =
      'Mozilla/5.0 (X11; Ubuntu; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0';
    expect(parseUserAgentDevice(linuxUa)).toBe('Linux • Firefox');
  });

  it('detects CLI tools and bots cleanly', () => {
    expect(parseUserAgentDevice('curl/8.5.0')).toBe('CLI • curl');
    expect(parseUserAgentDevice('PostmanRuntime/7.39.0')).toBe('CLI • Postman');
    expect(parseUserAgentDevice('Wget/1.21.4')).toBe('CLI • wget');
    expect(
      parseUserAgentDevice(
        'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
      )
    ).toBe('Bot / Crawler');
  });

  it('returns Unknown Device for unrecognized non-empty UA strings', () => {
    expect(parseUserAgentDevice('CustomEmbeddedClient/1.0')).toBe(
      'Unknown Device'
    );
  });
});
