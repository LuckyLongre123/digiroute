import { describe, it, expect, mock, beforeEach } from 'bun:test';
import type { AddressPayload } from '@/lib/prisma';

// Controllable test fixtures & spies (isolated from real DB and real addresses.json)
let mockSession: { user: { id: string; email: string; name: string; role: 'user' | 'admin' } } | null = null;
let memoryDbRows: AddressPayload[] = [];
let mockFsJson = '[]';

const updateSpy = mock(
  async (
    _filter: Record<string, unknown>,
    _data: Record<string, unknown>
  ) => undefined
);
const revalidatePathSpy = mock((_path: string, _type?: 'layout' | 'page') => {});

function matchesFilter(row: AddressPayload, filter: Record<string, unknown>): boolean {
  return Object.entries(filter).every(([key, value]) => {
    return (row as unknown as Record<string, unknown>)[key] === value;
  });
}

mock.module('node:fs/promises', () => {
  const mockedFs = {
    mkdir: async () => undefined,
    readFile: async () => mockFsJson,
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
            first: async () => memoryDbRows.find((r) => matchesFilter(r, filter)) || null,
            all: async () => memoryDbRows.filter((r) => matchesFilter(r, filter)),
            orderBy: () => ({
              all: async () => memoryDbRows.filter((r) => matchesFilter(r, filter)),
            }),
            update: async (data: Record<string, unknown>) => {
              updateSpy(filter, data);
              const idx = memoryDbRows.findIndex((r) => matchesFilter(r, filter));
              if (idx >= 0) {
                memoryDbRows[idx] = { ...memoryDbRows[idx], ...data };
                return memoryDbRows[idx];
              }
              return null;
            },
            delete: async () => {
              memoryDbRows = memoryDbRows.filter((r) => !matchesFilter(r, filter));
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
  getSession: async () => mockSession,
  hashPassword: async (pw: string) => `hashed:${pw}`,
  verifyPassword: async (pw: string, storedHash: string) =>
    storedHash === `hashed:${pw}`,
}));

mock.module('next/cache', () => ({
  revalidatePath: (path: string, type?: 'layout' | 'page') => {
    revalidatePathSpy(path, type);
  },
}));

const { evaluateClaimEligibility } = await import('@/lib/address/ownership');
const { getUserAddressBySlugOrId } = await import('@/lib/prisma');
const { makeAddressPermanentAction } = await import('@/app/actions/claimAddress');

function createSampleAddress(overrides: Partial<AddressPayload> = {}): AddressPayload {
  return {
    id: 'addr_test_123',
    slug: 'dg-test-123',
    digipin: '39J-M99-P923',
    baseLat: 28.508829,
    baseLng: 77.234338,
    entranceLat: 28.508829,
    entranceLng: 77.234338,
    floor: '2nd Floor',
    flat: '204',
    landmark: 'Near Gate 1',
    label: 'Home',
    routingNotes: null,
    doorwayPhotoUrl: null,
    passcode: null,
    isEphemeral: true,
    expiresAt: '2026-12-05T10:00:00.000Z',
    userId: null,
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('QR Make Permanent Ownership, Idempotency & Scoped Lookup', () => {
  beforeEach(() => {
    mockSession = {
      user: {
        id: 'user-alice',
        email: 'alice@example.com',
        name: 'Alice',
        role: 'user',
      },
    };
    memoryDbRows = [];
    mockFsJson = '[]';
    updateSpy.mockClear();
    revalidatePathSpy.mockClear();
  });

  it('evaluateClaimEligibility allows unclaimed or self-owned records and rejects cross-user ownership', () => {
    expect(evaluateClaimEligibility(null, 'user-alice')).toBe('allow');
    expect(evaluateClaimEligibility(undefined, 'user-alice')).toBe('allow');
    expect(evaluateClaimEligibility('user-alice', 'user-alice')).toBe('allow');
    expect(evaluateClaimEligibility('user-bob', 'user-alice')).toBe('forbidden');
  });

  it('makeAddressPermanentAction enforces 401 unauthenticated, 403 cross-user forbidden, and 404 not found', async () => {
    mockSession = null;
    const unauth = await makeAddressPermanentAction('dg-test-123');
    expect(unauth.success).toBe(false);
    expect(unauth.status).toBe(401);
    expect(unauth.requiresAuth).toBe(true);

    mockSession = {
      user: {
        id: 'user-alice',
        email: 'alice@example.com',
        name: 'Alice',
        role: 'user',
      },
    };
    memoryDbRows = [createSampleAddress({ userId: 'user-bob' })];
    const forbidden = await makeAddressPermanentAction('dg-test-123');
    expect(forbidden.success).toBe(false);
    expect(forbidden.status).toBe(403);
    expect(forbidden.forbidden).toBe(true);
    expect(updateSpy).not.toHaveBeenCalled();

    memoryDbRows = [];
    mockFsJson = '[]';
    const missing = await makeAddressPermanentAction('dg-does-not-exist');
    expect(missing.success).toBe(false);
    expect(missing.status).toBe(404);
  });

  it('makeAddressPermanentAction is idempotent sequentially and concurrently and revalidates /dashboard and /dashboard/address/[slug]', async () => {
    memoryDbRows = [createSampleAddress({ userId: null, isEphemeral: true })];

    const [first, second] = await Promise.all([
      makeAddressPermanentAction('dg-test-123'),
      makeAddressPermanentAction('dg-test-123'),
    ]);

    expect(first.success).toBe(true);
    expect(first.status).toBe(200);
    expect(first.address?.userId).toBe('user-alice');
    expect(first.address?.expiresAt).toBeNull();
    expect(first.address?.isEphemeral).toBe(false);

    expect(second.success).toBe(true);
    expect(second.status).toBe(200);
    expect(second.address?.userId).toBe('user-alice');
    expect(second.address?.expiresAt).toBeNull();
    expect(second.address?.isEphemeral).toBe(false);

    const third = await makeAddressPermanentAction('dg-test-123');
    expect(third.success).toBe(true);
    expect(third.status).toBe(200);

    expect(revalidatePathSpy).toHaveBeenCalledWith('/dashboard', undefined);
    expect(revalidatePathSpy).toHaveBeenCalledWith(
      '/dashboard/address/dg-test-123',
      undefined
    );
  });

  it('getUserAddressBySlugOrId scopes strictly by (slug OR id) AND userId', async () => {
    const aliceOwned = createSampleAddress({
      id: 'addr_alice_1',
      slug: 'dg-alice-1',
      userId: 'user-alice',
      isEphemeral: false,
      expiresAt: null,
    });
    const bobOwned = createSampleAddress({
      id: 'addr_bob_1',
      slug: 'dg-bob-1',
      userId: 'user-bob',
      isEphemeral: false,
      expiresAt: null,
    });
    const unowned = createSampleAddress({
      id: 'addr_guest_1',
      slug: 'dg-guest-1',
      userId: null,
    });

    memoryDbRows = [aliceOwned, bobOwned, unowned];

    const bySlug = await getUserAddressBySlugOrId('user-alice', 'dg-alice-1');
    expect(bySlug?.slug).toBe('dg-alice-1');
    expect(bySlug?.userId).toBe('user-alice');

    const byId = await getUserAddressBySlugOrId('user-alice', 'addr_alice_1');
    expect(byId?.id).toBe('addr_alice_1');
    expect(byId?.userId).toBe('user-alice');

    expect(await getUserAddressBySlugOrId('user-alice', 'dg-bob-1')).toBeNull();
    expect(await getUserAddressBySlugOrId('user-alice', 'addr_bob_1')).toBeNull();
    expect(await getUserAddressBySlugOrId('user-alice', 'dg-guest-1')).toBeNull();
    expect(await getUserAddressBySlugOrId('user-alice', 'addr_guest_1')).toBeNull();
  });
});
