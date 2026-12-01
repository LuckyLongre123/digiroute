import { describe, it, expect, mock, beforeEach } from 'bun:test';
import type { NextRequest } from 'next/server';
import type { AddressPayload } from '@/lib/prisma';

let memoryDbRows: AddressPayload[] = [];
let mockFsJson = '[]';
let shouldThrowDb = false;
let shouldThrowFs = false;

function matchesFilter(
  row: AddressPayload,
  filter: Record<string, unknown>
): boolean {
  return Object.entries(filter).every(([key, value]) => {
    return (row as unknown as Record<string, unknown>)[key] === value;
  });
}

mock.module('node:fs/promises', () => {
  const mockedFs = {
    mkdir: async () => undefined,
    readFile: async () => {
      if (shouldThrowFs) throw new Error('FS read error');
      return mockFsJson;
    },
    writeFile: async (_file: string, content: string) => {
      mockFsJson = content;
    },
  };
  return {
    default: mockedFs,
    ...mockedFs,
  };
});

mock.module('@/prisma/db', () => ({
  db: {
    orm: {
      public: {
        Address: {
          where: (filter: Record<string, unknown>) => ({
            first: async () => {
              if (shouldThrowDb) throw new Error('DB connection failure');
              return memoryDbRows.find((r) => matchesFilter(r, filter)) || null;
            },
            all: async () => {
              if (shouldThrowDb) throw new Error('DB connection failure');
              return memoryDbRows.filter((r) => matchesFilter(r, filter));
            },
            orderBy: () => ({
              all: async () =>
                memoryDbRows.filter((r) => matchesFilter(r, filter)),
            }),
            update: async (data: Record<string, unknown>) => {
              const idx = memoryDbRows.findIndex((r) =>
                matchesFilter(r, filter)
              );
              if (idx >= 0) {
                memoryDbRows[idx] = { ...memoryDbRows[idx], ...data };
                return memoryDbRows[idx];
              }
              return null;
            },
            delete: async () => {
              memoryDbRows = memoryDbRows.filter(
                (r) => !matchesFilter(r, filter)
              );
            },
          }),
          create: async (data: AddressPayload) => {
            memoryDbRows.push(data);
            return data;
          },
        },
      },
    },
  },
}));

mock.module('@/lib/auth', () => ({
  getSession: async () => null,
  hashPassword: async (pw: string) => `hashed:${pw}`,
  verifyPassword: async (pw: string, storedHash: string) =>
    storedHash === `hashed:${pw}`,
}));

const { GET } = await import('@/app/api/address/[slug]/route');
const { getAddressAction } = await import('@/app/actions/getAddress');
const { verifyAddressPasscode } = await import('@/app/actions/verifyPasscode');

function createSampleAddress(
  overrides: Partial<AddressPayload> = {}
): AddressPayload {
  return {
    id: 'addr_pub_1',
    slug: 'dg-pub-1',
    digipin: '39J-M99-P923',
    baseLat: 28.508829,
    baseLng: 77.234338,
    entranceLat: 28.508829,
    entranceLng: 77.234338,
    floor: '2nd Floor',
    flat: '204',
    landmark: 'Near Gate 1',
    label: 'Home',
    routingNotes: 'Call on arrival',
    doorwayPhotoUrl: null,
    passcode: null,
    isEphemeral: false,
    expiresAt: null,
    isActive: true,
    createdDevice: 'Android • Chrome',
    userAgent: 'Mozilla/5.0 (Linux; Android 14)',
    userId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('Public Availability Normalization (Address is not available)', () => {
  beforeEach(() => {
    memoryDbRows = [];
    mockFsJson = '[]';
    shouldThrowDb = false;
    shouldThrowFs = false;
  });

  it('GET /api/address/[slug] returns uniform 404 without leaks for missing, empty, expired, and inactive records', async () => {
    const req = {} as NextRequest;

    // Missing / whitespace slug
    const emptyRes = await GET(req, { params: Promise.resolve({ slug: '   ' }) });
    expect(emptyRes.status).toBe(404);
    expect(emptyRes.headers.get('Cache-Control')).toBe('no-store, max-age=0');
    const emptyBody = await emptyRes.json();
    expect(emptyBody).toEqual({ error: 'Address is not available' });

    // Unknown record
    const missingRes = await GET(req, {
      params: Promise.resolve({ slug: 'dg-unknown-404' }),
    });
    expect(missingRes.status).toBe(404);
    expect(await missingRes.json()).toEqual({
      error: 'Address is not available',
    });

    // Expired record (must NOT return 410, isExpired, or partial address)
    memoryDbRows = [
      createSampleAddress({
        slug: 'dg-expired-1',
        isEphemeral: true,
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
    ];
    const expiredRes = await GET(req, {
      params: Promise.resolve({ slug: 'dg-expired-1' }),
    });
    expect(expiredRes.status).toBe(404);
    expect(expiredRes.headers.get('Cache-Control')).toBe('no-store, max-age=0');
    const expiredBody = await expiredRes.json();
    expect(expiredBody).toEqual({ error: 'Address is not available' });
    expect(expiredBody.isExpired).toBeUndefined();
    expect(expiredBody.address).toBeUndefined();

    // Inactive / Revoked record
    memoryDbRows = [
      createSampleAddress({
        slug: 'dg-revoked-1',
        isActive: false,
      }),
    ];
    const revokedRes = await GET(req, {
      params: Promise.resolve({ slug: 'dg-revoked-1' }),
    });
    expect(revokedRes.status).toBe(404);
    const revokedBody = await revokedRes.json();
    expect(revokedBody).toEqual({ error: 'Address is not available' });
    expect(revokedBody.address).toBeUndefined();
  });

  it('GET /api/address/[slug] returns 500 with uniform message and NO_STORE_HEADERS on unexpected error', async () => {
    const req = {} as NextRequest;
    const throwingRes = await GET(req, {
      params: Promise.reject(new Error('Internal params boom')),
    });
    expect(throwingRes.status).toBe(500);
    expect(throwingRes.headers.get('Cache-Control')).toBe('no-store, max-age=0');
    expect(await throwingRes.json()).toEqual({
      error: 'Address is not available',
    });
  });

  it('GET /api/address/[slug] still returns active unlocked and locked addresses with NO_STORE_HEADERS', async () => {
    const req = {} as NextRequest;
    memoryDbRows = [
      createSampleAddress({
        slug: 'dg-active-open',
        isActive: true,
        passcode: null,
      }),
      createSampleAddress({
        slug: 'dg-active-locked',
        isActive: true,
        passcode: 'hashed:4321',
      }),
    ];

    const openRes = await GET(req, {
      params: Promise.resolve({ slug: 'dg-active-open' }),
    });
    expect(openRes.status).toBe(200);
    expect(openRes.headers.get('Cache-Control')).toBe('no-store, max-age=0');
    const openBody = await openRes.json();
    expect(openBody.address.slug).toBe('dg-active-open');
    expect(openBody.address.isLocked).toBe(false);

    const lockedRes = await GET(req, {
      params: Promise.resolve({ slug: 'dg-active-locked' }),
    });
    expect(lockedRes.status).toBe(200);
    const lockedBody = await lockedRes.json();
    expect(lockedBody.address.slug).toBe('dg-active-locked');
    expect(lockedBody.address.isLocked).toBe(true);
    expect(lockedBody.address.floor).toBeUndefined();
  });

  it('getAddressAction returns uniform unavailable error without isExpired across missing, expired, and inactive states', async () => {
    const empty = await getAddressAction('   ');
    expect(empty).toEqual({
      success: false,
      error: 'Address is not available',
    });

    const missing = await getAddressAction('dg-does-not-exist');
    expect(missing).toEqual({
      success: false,
      error: 'Address is not available',
    });

    memoryDbRows = [
      createSampleAddress({
        slug: 'dg-exp-action',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
      createSampleAddress({
        slug: 'dg-inact-action',
        isActive: false,
      }),
      createSampleAddress({
        slug: 'dg-active-action',
        isActive: true,
      }),
    ];

    const expired = await getAddressAction('dg-exp-action');
    expect(expired).toEqual({
      success: false,
      error: 'Address is not available',
    });
    expect('isExpired' in expired).toBe(false);

    const inactive = await getAddressAction('dg-inact-action');
    expect(inactive).toEqual({
      success: false,
      error: 'Address is not available',
    });

    const active = await getAddressAction('dg-active-action');
    expect(active.success).toBe(true);
    expect(active.address?.slug).toBe('dg-active-action');
  });

  it('verifyAddressPasscode returns uniform unavailable error without isExpired and keeps passcode checks for active records', async () => {
    const emptySlug = await verifyAddressPasscode('  ', '1234');
    expect(emptySlug).toEqual({
      success: false,
      error: 'Address is not available',
    });

    const blankPasscode = await verifyAddressPasscode('dg-any', '   ');
    expect(blankPasscode).toEqual({
      success: false,
      error: 'Passcode is required.',
    });

    const missing = await verifyAddressPasscode('dg-missing', '1234');
    expect(missing).toEqual({
      success: false,
      error: 'Address is not available',
    });

    memoryDbRows = [
      createSampleAddress({
        slug: 'dg-exp-pin',
        passcode: 'hashed:1234',
        expiresAt: '2020-01-01T00:00:00.000Z',
      }),
      createSampleAddress({
        slug: 'dg-inact-pin',
        passcode: 'hashed:1234',
        isActive: false,
      }),
      createSampleAddress({
        slug: 'dg-active-pin',
        passcode: 'hashed:1234',
        isActive: true,
      }),
    ];

    const expired = await verifyAddressPasscode('dg-exp-pin', '1234');
    expect(expired).toEqual({
      success: false,
      error: 'Address is not available',
    });
    expect('isExpired' in expired).toBe(false);

    const inactive = await verifyAddressPasscode('dg-inact-pin', '1234');
    expect(inactive).toEqual({
      success: false,
      error: 'Address is not available',
    });

    const wrong = await verifyAddressPasscode('dg-active-pin', '9999');
    expect(wrong).toEqual({
      success: false,
      error: 'Incorrect passcode. Please try again.',
    });

    const right = await verifyAddressPasscode('dg-active-pin', '1234');
    expect(right.success).toBe(true);
    expect(right.address?.slug).toBe('dg-active-pin');
  });
});
