import { describe, it, expect } from 'bun:test';
import {
  UNAVAILABLE_ADDRESS_MESSAGE,
  isAddressAvailable,
  getAddressStatusInfo,
  formatCreationDevice,
  formatAddressCreatedAt,
} from './status';

describe('UNAVAILABLE_ADDRESS_MESSAGE', () => {
  it('matches the exact locked copy', () => {
    expect(UNAVAILABLE_ADDRESS_MESSAGE).toBe('Address is not available');
  });
});

describe('isAddressAvailable', () => {
  const now = new Date('2026-12-01T12:00:00.000Z').getTime();

  it('returns false for null or undefined address', () => {
    expect(isAddressAvailable(null, now)).toBe(false);
    expect(isAddressAvailable(undefined, now)).toBe(false);
  });

  it('returns false when isActive is false', () => {
    expect(
      isAddressAvailable(
        { isActive: false, expiresAt: null, isEphemeral: false },
        now
      )
    ).toBe(false);
  });

  it('returns false when expiresAt is a valid timestamp strictly before nowMs', () => {
    expect(
      isAddressAvailable(
        {
          isActive: true,
          expiresAt: '2026-12-01T11:59:59.000Z',
          isEphemeral: true,
        },
        now
      )
    ).toBe(false);
  });

  it('returns true for active permanent, active future-expiry, and legacy records missing isActive', () => {
    expect(
      isAddressAvailable(
        { isActive: true, expiresAt: null, isEphemeral: false },
        now
      )
    ).toBe(true);

    expect(
      isAddressAvailable(
        {
          isActive: true,
          expiresAt: '2026-12-01T12:30:00.000Z',
          isEphemeral: true,
        },
        now
      )
    ).toBe(true);

    // Legacy record without isActive
    expect(
      isAddressAvailable({ expiresAt: null, isEphemeral: false }, now)
    ).toBe(true);
  });

  it('ignores invalid expiresAt strings safely', () => {
    expect(
      isAddressAvailable(
        { isActive: true, expiresAt: 'not-a-date', isEphemeral: false },
        now
      )
    ).toBe(true);
  });
});

describe('getAddressStatusInfo', () => {
  const now = new Date('2026-12-01T12:00:00.000Z').getTime();

  it('prioritizes isActive === false as Inactive / Revoked even if expired', () => {
    const info = getAddressStatusInfo(
      {
        isActive: false,
        expiresAt: '2026-12-01T10:00:00.000Z',
        isEphemeral: true,
      },
      now
    );
    expect(info.kind).toBe('inactive');
    expect(info.badgeText).toBe('Inactive / Revoked');
  });

  it('returns Expired (at <timestamp>) when valid expiresAt <= nowMs', () => {
    const past = getAddressStatusInfo(
      {
        isActive: true,
        expiresAt: '2026-12-01T10:00:00.000Z',
        isEphemeral: true,
      },
      now
    );
    expect(past.kind).toBe('expired');
    expect(past.badgeText.startsWith('Expired (at ')).toBe(true);
    expect(past.badgeText.endsWith(')')).toBe(true);

    const exact = getAddressStatusInfo(
      {
        isActive: true,
        expiresAt: '2026-12-01T12:00:00.000Z',
        isEphemeral: true,
      },
      now
    );
    expect(exact.kind).toBe('expired');
  });

  it('returns Active • Guest for ephemeral active addresses and Active • Permanent for permanent ones', () => {
    const guest = getAddressStatusInfo(
      {
        isActive: true,
        expiresAt: '2026-12-01T14:00:00.000Z',
        isEphemeral: true,
      },
      now
    );
    expect(guest.kind).toBe('active');
    expect(guest.badgeText).toBe('Active • Guest');

    const permanent = getAddressStatusInfo(
      {
        expiresAt: null,
        isEphemeral: false,
      },
      now
    );
    expect(permanent.kind).toBe('active');
    expect(permanent.badgeText).toBe('Active • Permanent');
  });
});

describe('formatCreationDevice & formatAddressCreatedAt', () => {
  it('formats creation device with Unknown (Legacy) fallback', () => {
    expect(formatCreationDevice('Android • Chrome')).toBe('Android • Chrome');
    expect(formatCreationDevice('  Windows • Edge  ')).toBe('Windows • Edge');
    expect(formatCreationDevice(null)).toBe('Unknown (Legacy)');
    expect(formatCreationDevice(undefined)).toBe('Unknown (Legacy)');
    expect(formatCreationDevice('   ')).toBe('Unknown (Legacy)');
  });

  it('formats createdAt with date & time or em-dash fallback', () => {
    expect(formatAddressCreatedAt(null)).toBe('—');
    expect(formatAddressCreatedAt(undefined)).toBe('—');
    expect(formatAddressCreatedAt('invalid-date')).toBe('—');

    const iso = '2026-12-01T10:15:30.000Z';
    const expected = new Date(iso).toLocaleString();
    expect(formatAddressCreatedAt(iso)).toBe(expected);
  });
});
