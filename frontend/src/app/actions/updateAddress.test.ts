import { describe, it, expect, mock, beforeEach } from 'bun:test';
import type { AddressPayload } from '@/lib/prisma';

let mockSession: {
  user: { id: string; email: string; name: string; role: 'user' | 'admin' };
} | null = null;
let memoryDbRows: AddressPayload[] = [];
let mockFsJson = '[]';

const updateSpy = mock(
  async (
    _filter: Record<string, unknown>,
    _data: Record<string, unknown>
  ) => undefined
);
const revalidatePathSpy = mock(
  (_path: string, _type?: 'layout' | 'page') => {}
);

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
            first: async () =>
              memoryDbRows.find((r) => matchesFilter(r, filter)) || null,
            all: async () =>
              memoryDbRows.filter((r) => matchesFilter(r, filter)),
            orderBy: () => ({
              all: async () =>
                memoryDbRows.filter((r) => matchesFilter(r, filter)),
            }),
            update: async (data: Record<string, unknown>) => {
              updateSpy(filter, data);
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
  getSession: async () => mockSession,
}));

mock.module('next/cache', () => ({
  revalidatePath: (path: string, type?: 'layout' | 'page') => {
    revalidatePathSpy(path, type);
  },
}));

const { updateUserAddress, getAddressBySlug } = await import('@/lib/prisma');
const { updateAddressAction } = await import('@/app/actions/updateAddress');

function createSampleAddress(
  overrides: Partial<AddressPayload> = {}
): AddressPayload {
  return {
    id: 'addr_update_123',
    slug: 'dg-update-123',
    digipin: '39J-M99-P923',
    baseLat: 28.508829,
    baseLng: 77.234338,
    entranceLat: 28.508829,
    entranceLng: 77.234338,
    floor: '2nd Floor',
    flat: '204',
    landmark: 'Old Landmark',
    label: 'Home',
    routingNotes: 'Old Routing Notes',
    doorwayPhotoUrl: null,
    passcode: null,
    isEphemeral: false,
    expiresAt: null,
    userId: 'user-alice',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

describe('Visible Landmark Sync, Cache Non-Clobber & Revalidation', () => {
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

  it('updateAddressAction persists updated landmark and syncs routingNotes even when routingNotes is omitted', async () => {
    const initial = createSampleAddress({
      slug: 'dg-sync-1',
      id: 'addr_sync_1',
    });
    memoryDbRows = [initial];

    const result = await updateAddressAction({
      slugOrId: 'dg-sync-1',
      landmark: '  Opposite Metro Pillar 42  ',
    });

    expect(result.success).toBe(true);
    expect(result.address?.landmark).toBe('Opposite Metro Pillar 42');
    expect(result.address?.routingNotes).toBe('Opposite Metro Pillar 42');
    expect(memoryDbRows[0].landmark).toBe('Opposite Metro Pillar 42');
    expect(memoryDbRows[0].routingNotes).toBe('Opposite Metro Pillar 42');
  });

  it('saving an empty or whitespace-only landmark explicitly clears both landmark and routingNotes to null', async () => {
    const first = createSampleAddress({
      slug: 'dg-clear-1',
      id: 'addr_clear_1',
      landmark: 'Old Gate',
      routingNotes: 'Stale Routing Notes',
    });
    memoryDbRows = [first];

    const actionRes = await updateAddressAction({
      slugOrId: 'dg-clear-1',
      landmark: '   ',
    });

    expect(actionRes.success).toBe(true);
    expect(actionRes.address?.landmark).toBeNull();
    expect(actionRes.address?.routingNotes).toBeNull();
    expect(memoryDbRows[0].landmark).toBeNull();
    expect(memoryDbRows[0].routingNotes).toBeNull();

    const second = createSampleAddress({
      slug: 'dg-clear-2',
      id: 'addr_clear_2',
      landmark: 'Old Gate 2',
      routingNotes: 'Stale Notes 2',
    });
    memoryDbRows = [second];

    const dbRes = await updateUserAddress('user-alice', 'dg-clear-2', {
      landmark: '',
    });

    expect(dbRes?.landmark).toBeNull();
    expect(dbRes?.routingNotes).toBeNull();
    expect(memoryDbRows[0].landmark).toBeNull();
    expect(memoryDbRows[0].routingNotes).toBeNull();
  });

  it('updateUserAddress is not clobbered by stale addresses.json contents during ensureLocalStorage()', async () => {
    const staleRecord = createSampleAddress({
      slug: 'dg-stale-disk-1',
      id: 'addr_stale_disk_1',
      landmark: 'Stale Disk Landmark',
      routingNotes: 'Stale Disk Routing Notes',
    });
    memoryDbRows = [];
    mockFsJson = JSON.stringify([staleRecord]);

    const updated = await updateUserAddress('user-alice', 'dg-stale-disk-1', {
      landmark: 'Fresh Saved Landmark',
    });

    expect(updated?.landmark).toBe('Fresh Saved Landmark');
    expect(updated?.routingNotes).toBe('Fresh Saved Landmark');

    const readBack = await getAddressBySlug('dg-stale-disk-1');
    expect(readBack?.landmark).toBe('Fresh Saved Landmark');
    expect(readBack?.routingNotes).toBe('Fresh Saved Landmark');

    const persistedList: AddressPayload[] = JSON.parse(mockFsJson);
    const persisted = persistedList.find(
      (item) => item.slug === 'dg-stale-disk-1'
    );
    expect(persisted?.landmark).toBe('Fresh Saved Landmark');
    expect(persisted?.routingNotes).toBe('Fresh Saved Landmark');
  });

  it('partial updates preserve existing landmark and routingNotes without overwriting with undefined', async () => {
    const initial = createSampleAddress({
      slug: 'dg-partial-1',
      id: 'addr_partial_1',
      label: 'Old Label',
      landmark: 'Preserved Landmark',
      routingNotes: 'Preserved Notes',
    });
    memoryDbRows = [initial];

    const actionRes = await updateAddressAction({
      slugOrId: 'dg-partial-1',
      label: 'New Label',
    });

    expect(actionRes.success).toBe(true);
    expect(actionRes.address?.label).toBe('New Label');
    expect(actionRes.address?.landmark).toBe('Preserved Landmark');
    expect(actionRes.address?.routingNotes).toBe('Preserved Notes');
    expect(memoryDbRows[0].landmark).toBe('Preserved Landmark');
    expect(memoryDbRows[0].routingNotes).toBe('Preserved Notes');
  });

  it('updateAddressAction enforces auth/ownership and revalidates public card, API, and dashboard paths', async () => {
    const owned = createSampleAddress({
      slug: 'dg-reval-1',
      id: 'addr_reval_1',
      userId: 'user-alice',
    });
    memoryDbRows = [owned];

    // Unauthenticated rejected
    mockSession = null;
    const unauth = await updateAddressAction({
      slugOrId: 'addr_reval_1',
      landmark: 'Unauthorized Change',
    });
    expect(unauth.success).toBe(false);
    expect(revalidatePathSpy).not.toHaveBeenCalled();

    // Cross-user rejected
    mockSession = {
      user: {
        id: 'user-bob',
        email: 'bob@example.com',
        name: 'Bob',
        role: 'user',
      },
    };
    const crossUser = await updateAddressAction({
      slugOrId: 'addr_reval_1',
      landmark: 'Cross User Change',
    });
    expect(crossUser.success).toBe(false);
    expect(revalidatePathSpy).not.toHaveBeenCalled();

    // Owner succeeds and revalidates all required paths
    mockSession = {
      user: {
        id: 'user-alice',
        email: 'alice@example.com',
        name: 'Alice',
        role: 'user',
      },
    };
    const ok = await updateAddressAction({
      slugOrId: 'addr_reval_1',
      landmark: 'Updated Gate 7',
    });
    expect(ok.success).toBe(true);

    expect(revalidatePathSpy).toHaveBeenCalledWith('/a/dg-reval-1', undefined);
    expect(revalidatePathSpy).toHaveBeenCalledWith(
      '/api/address/dg-reval-1',
      undefined
    );
    expect(revalidatePathSpy).toHaveBeenCalledWith('/dashboard', undefined);
    expect(revalidatePathSpy).toHaveBeenCalledWith('/dashboard', 'layout');
    expect(revalidatePathSpy).toHaveBeenCalledWith(
      '/dashboard/address/dg-reval-1',
      undefined
    );
    expect(revalidatePathSpy).toHaveBeenCalledWith(
      '/dashboard/address/addr_reval_1',
      undefined
    );
    expect(revalidatePathSpy).toHaveBeenCalledWith(
      '/dashboard/manage/dg-reval-1',
      undefined
    );
    expect(revalidatePathSpy).toHaveBeenCalledWith('/create/qr', undefined);
    expect(revalidatePathSpy).toHaveBeenCalledWith('/admin/overview', undefined);
  });
});
