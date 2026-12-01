export const UNAVAILABLE_ADDRESS_MESSAGE = 'Address is not available';

export interface AddressStatusInput {
  isActive?: boolean | null;
  isEphemeral?: boolean | null;
  expiresAt?: string | null;
}

export type AddressStatusKind = 'active' | 'expired' | 'inactive';

export interface AddressStatusInfo {
  kind: AddressStatusKind;
  badgeText: string;
}

function parseValidTimestamp(value?: string | null): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? null : ms;
}

/**
 * Determine whether a micro-address is publicly available at `nowMs`.
 * Returns false if missing, deactivated (`isActive === false`), or expired (`expiresAt <= nowMs`).
 * Legacy records with undefined `isActive` default to active.
 */
export function isAddressAvailable(
  address?: AddressStatusInput | null,
  nowMs: number = Date.now()
): boolean {
  if (!address) return false;
  if (address.isActive === false) return false;

  const expiryMs = parseValidTimestamp(address.expiresAt);
  if (expiryMs !== null && expiryMs <= nowMs) {
    return false;
  }

  return true;
}

/**
 * Compute real underlying status for Admin displays with strict precedence:
 * 1. `isActive === false` -> 'inactive' ('Inactive / Revoked')
 * 2. Valid `expiresAt <= nowMs` -> 'expired' ('Expired (at <timestamp>)')
 * 3. Active -> 'active' ('Active • Guest' or 'Active • Permanent')
 */
export function getAddressStatusInfo(
  address: AddressStatusInput,
  nowMs: number = Date.now()
): AddressStatusInfo {
  if (address.isActive === false) {
    return {
      kind: 'inactive',
      badgeText: 'Inactive / Revoked',
    };
  }

  const expiryMs = parseValidTimestamp(address.expiresAt);
  if (expiryMs !== null && expiryMs <= nowMs) {
    const formatted = new Date(expiryMs).toLocaleString();
    return {
      kind: 'expired',
      badgeText: `Expired (at ${formatted})`,
    };
  }

  return {
    kind: 'active',
    badgeText: address.isEphemeral ? 'Active • Guest' : 'Active • Permanent',
  };
}

/**
 * Format creation device for Admin UI with clean legacy fallback.
 */
export function formatCreationDevice(createdDevice?: string | null): string {
  if (typeof createdDevice !== 'string') return 'Unknown (Legacy)';
  const trimmed = createdDevice.trim();
  return trimmed.length > 0 ? trimmed : 'Unknown (Legacy)';
}

/**
 * Format full creation date and time for Admin UI.
 */
export function formatAddressCreatedAt(createdAt?: string | null): string {
  const ms = parseValidTimestamp(createdAt);
  if (ms === null) return '—';
  return new Date(ms).toLocaleString();
}
