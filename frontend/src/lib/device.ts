const MAX_USER_AGENT_LENGTH = 500;

/**
 * Trim and bound an incoming User-Agent string before storage.
 * Returns null for missing, empty, or whitespace-only inputs.
 */
export function sanitizeUserAgent(raw?: string | null): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, MAX_USER_AGENT_LENGTH);
}

/**
 * Parse a User-Agent string into a concise 'OS • Browser' summary.
 * Uses ordered substring / non-backtracking regex checks to avoid OS/browser spoofing overlaps.
 */
export function parseUserAgentDevice(raw?: string | null): string | null {
  const ua = sanitizeUserAgent(raw);
  if (!ua) return null;

  const lower = ua.toLowerCase();

  // Check explicit CLI / API tools first
  if (lower.includes('curl/')) return 'CLI • curl';
  if (lower.includes('postmanruntime/')) return 'CLI • Postman';
  if (lower.includes('wget/')) return 'CLI • wget';

  // Check bots / crawlers
  if (
    lower.includes('googlebot') ||
    lower.includes('bingbot') ||
    lower.includes('slurp') ||
    lower.includes('duckduckbot') ||
    lower.includes('baiduspider') ||
    lower.includes('yandexbot') ||
    /\bbot\b|\bcrawler\b|\bspider\b/.test(lower)
  ) {
    return 'Bot / Crawler';
  }

  // OS detection (ordered: iOS before macOS, Android before Linux, ChromeOS before Linux)
  let os: string | null = null;
  if (/iphone|ipad|ipod/.test(lower)) {
    os = 'iOS';
  } else if (lower.includes('android')) {
    os = 'Android';
  } else if (lower.includes('windows')) {
    os = 'Windows';
  } else if (lower.includes('cros')) {
    os = 'ChromeOS';
  } else if (lower.includes('macintosh') || lower.includes('mac os x')) {
    os = 'macOS';
  } else if (lower.includes('linux')) {
    os = 'Linux';
  }

  // Browser detection (ordered: Edge, Opera, Samsung Internet before Chrome; Chrome/CriOS before Safari)
  let browser: string | null = null;
  if (/edg\/|edga\/|edgios\//.test(lower)) {
    browser = 'Edge';
  } else if (/opr\/|opera/.test(lower)) {
    browser = 'Opera';
  } else if (lower.includes('samsungbrowser/')) {
    browser = 'Samsung Internet';
  } else if (/chrome\/|crios\//.test(lower)) {
    browser = 'Chrome';
  } else if (/firefox\/|fxios\//.test(lower)) {
    browser = 'Firefox';
  } else if (lower.includes('safari/')) {
    browser = 'Safari';
  }

  if (os && browser) {
    return `${os} • ${browser}`;
  }
  if (os) {
    return os;
  }
  if (browser) {
    return browser;
  }

  return 'Unknown Device';
}
