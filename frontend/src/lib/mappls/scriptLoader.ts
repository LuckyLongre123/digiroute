export const MAPPLS_REFERRER_POLICY =
  'strict-origin-when-cross-origin' as const;

export interface MapplsScriptOptions {
  id: string;
  src: string;
  referrerPolicy?: ReferrerPolicy;
}

/**
 * Enforces the required Referrer-Policy on a new or reused Mappls <script>
 * element so the Origin Referer header is always sent for domain whitelisting.
 */
export function ensureMapplsScriptReferrerPolicy<
  T extends { referrerPolicy: string },
>(script: T, referrerPolicy: ReferrerPolicy = MAPPLS_REFERRER_POLICY): T {
  script.referrerPolicy = referrerPolicy;
  return script;
}

/**
 * Creates an async Mappls SDK/plugin <script> element with explicit
 * referrerPolicy configured to 'strict-origin-when-cross-origin'.
 */
export function createMapplsScriptElement(
  doc: Pick<Document, 'createElement'>,
  options: MapplsScriptOptions
): HTMLScriptElement {
  const script = doc.createElement('script');
  script.id = options.id;
  script.src = options.src;
  script.async = true;
  return ensureMapplsScriptReferrerPolicy(
    script,
    options.referrerPolicy ?? MAPPLS_REFERRER_POLICY
  );
}
