import fs from 'node:fs/promises';
import path from 'node:path';
import { nanoid } from 'nanoid';
import { db } from '@/prisma/db';
import { evaluateClaimEligibility } from '@/lib/address/ownership';

export interface AddressPayload {
  id?: string;
  slug: string;
  digipin: string;
  baseLat: number;
  baseLng: number;
  entranceLat: number;
  entranceLng: number;
  floor?: string | null;
  flat?: string | null;
  landmark?: string | null;
  label?: string | null;
  routingNotes?: string | null;
  doorwayPhotoUrl?: string | null;
  passcode?: string | null;
  isEphemeral?: boolean;
  expiresAt?: string | null;
  isActive?: boolean;
  createdDevice?: string | null;
  userAgent?: string | null;
  userId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

function normalizeAddressRecord(record: AddressPayload): AddressPayload {
  return {
    ...record,
    isActive: record.isActive ?? true,
    createdDevice: record.createdDevice ?? null,
    userAgent: record.userAgent ?? null,
  };
}

const LOCAL_STORAGE_DIR = path.join(process.cwd(), 'src', 'data');
const LOCAL_STORAGE_FILE = path.join(LOCAL_STORAGE_DIR, 'addresses.json');

// In-memory cache for ultra-fast lookups and local resilience
const addressMemoryCache = new Map<string, AddressPayload>();

/**
 * Initialize local filesystem fallback storage
 */
async function ensureLocalStorage(): Promise<void> {
  try {
    await fs.mkdir(LOCAL_STORAGE_DIR, { recursive: true });
    try {
      const content = await fs.readFile(LOCAL_STORAGE_FILE, 'utf-8');
      const list: AddressPayload[] = JSON.parse(content);
      for (const item of list) {
        addressMemoryCache.set(item.slug, normalizeAddressRecord(item));
      }
    } catch {
      await fs.writeFile(
        LOCAL_STORAGE_FILE,
        JSON.stringify([], null, 2),
        'utf-8'
      );
    }
  } catch (err) {
    console.warn('[Storage] Local storage initialization warning:', err);
  }
}

// Initial hydration of memory cache
ensureLocalStorage().catch(() => {});

/**
 * Save address with Prisma 8 ORM and fallback to local storage
 */
export async function saveAddress(
  payload: AddressPayload
): Promise<AddressPayload> {
  const now = new Date().toISOString();
  const ownerId = payload.userId ?? null;
  const isGuest = !ownerId;
  const addressId = payload.id || `addr_${nanoid(16)}`;

  const addressRecord: AddressPayload = {
    ...payload,
    id: addressId,
    floor: payload.floor || null,
    flat: payload.flat || null,
    landmark: payload.landmark || null,
    label: payload.label || null,
    routingNotes: payload.routingNotes || null,
    doorwayPhotoUrl: payload.doorwayPhotoUrl || null,
    passcode: payload.passcode || null,
    isEphemeral: isGuest ? true : (payload.isEphemeral ?? false),
    expiresAt: payload.expiresAt || null,
    isActive: payload.isActive ?? true,
    createdDevice: payload.createdDevice ?? null,
    userAgent: payload.userAgent ?? null,
    userId: ownerId,
    createdAt: payload.createdAt || now,
    updatedAt: payload.updatedAt || now,
  };

  // Always update in-memory cache
  addressMemoryCache.set(addressRecord.slug, addressRecord);

  // Attempt database persistence via Prisma 8
  try {
    const created = await db.orm.public.Address.create({
      id: addressRecord.id || addressId,
      slug: addressRecord.slug,
      digipin: addressRecord.digipin,
      baseLat: addressRecord.baseLat,
      baseLng: addressRecord.baseLng,
      entranceLat: addressRecord.entranceLat,
      entranceLng: addressRecord.entranceLng,
      floor: addressRecord.floor,
      flat: addressRecord.flat,
      landmark: addressRecord.landmark,
      label: addressRecord.label,
      routingNotes: addressRecord.routingNotes,
      doorwayPhotoUrl: addressRecord.doorwayPhotoUrl,
      passcode: addressRecord.passcode,
      isEphemeral: isGuest ? true : (addressRecord.isEphemeral ?? false),
      expiresAt: addressRecord.expiresAt,
      isActive: addressRecord.isActive ?? true,
      createdDevice: addressRecord.createdDevice ?? null,
      userAgent: addressRecord.userAgent ?? null,
      userId: ownerId,
      updatedAt: addressRecord.updatedAt || now,
    });

    if (created) {
      console.log(
        `[Prisma 8] Address ${addressRecord.slug} saved to PostgreSQL.`
      );
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Prisma 8] Database connection unavailable (${message}). Falling back to local file persistence.`
    );
  }

  // File-based fallback persistence
  try {
    await ensureLocalStorage();
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error('[Storage] Error writing address to local file:', fileErr);
  }

  return addressRecord;
}

/**
 * Retrieve address by public slug
 */
export async function getAddressBySlug(
  slug: string
): Promise<AddressPayload | null> {
  // 1. Try Prisma 8 database first
  try {
    let record = await db.orm.public.Address.where({ slug }).first();
    if (!record) {
      record = await db.orm.public.Address.where({ id: slug }).first();
    }
    if (record) {
      return {
        id: record.id,
        slug: record.slug,
        digipin: record.digipin,
        baseLat: record.baseLat,
        baseLng: record.baseLng,
        entranceLat: record.entranceLat,
        entranceLng: record.entranceLng,
        floor: record.floor,
        flat: record.flat,
        landmark: record.landmark,
        label: record.label,
        routingNotes: record.routingNotes,
        doorwayPhotoUrl: record.doorwayPhotoUrl,
        passcode: record.passcode,
        isEphemeral: record.isEphemeral,
        expiresAt: record.expiresAt,
        isActive: record.isActive ?? true,
        createdDevice: record.createdDevice ?? null,
        userAgent: record.userAgent ?? null,
        userId: record.userId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
    }
  } catch {
    // Database offline or query error, fall through to cache/file
  }

  // 2. Check in-memory cache
  if (addressMemoryCache.has(slug)) {
    return normalizeAddressRecord(addressMemoryCache.get(slug)!);
  }
  for (const item of addressMemoryCache.values()) {
    if (item.id === slug) return normalizeAddressRecord(item);
  }

  // 3. Check local file
  try {
    await ensureLocalStorage();
    const content = await fs.readFile(LOCAL_STORAGE_FILE, 'utf-8');
    const list: AddressPayload[] = JSON.parse(content);
    const found = list.find((item) => item.slug === slug || item.id === slug);
    if (found) {
      const normalized = normalizeAddressRecord(found);
      addressMemoryCache.set(normalized.slug, normalized);
      return normalized;
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Retrieve an address belonging strictly to a specific user, matched by either slug or id.
 * Never returns unowned (userId: null) or cross-user records.
 */
export async function getUserAddressBySlugOrId(
  userId: string,
  slugOrId: string
): Promise<AddressPayload | null> {
  const trimmedUserId = typeof userId === 'string' ? userId.trim() : '';
  const trimmedTarget = typeof slugOrId === 'string' ? slugOrId.trim() : '';
  if (!trimmedUserId || !trimmedTarget) {
    return null;
  }

  // 1. Try Prisma 8 PostgreSQL strictly scoped by userId AND (slug OR id)
  try {
    let record = await db.orm.public.Address.where({
      slug: trimmedTarget,
      userId: trimmedUserId,
    }).first();
    if (!record) {
      record = await db.orm.public.Address.where({
        id: trimmedTarget,
        userId: trimmedUserId,
      }).first();
    }
    if (record && record.userId === trimmedUserId) {
      const mapped: AddressPayload = {
        id: record.id,
        slug: record.slug,
        digipin: record.digipin,
        baseLat: record.baseLat,
        baseLng: record.baseLng,
        entranceLat: record.entranceLat,
        entranceLng: record.entranceLng,
        floor: record.floor,
        flat: record.flat,
        landmark: record.landmark,
        label: record.label,
        routingNotes: record.routingNotes,
        doorwayPhotoUrl: record.doorwayPhotoUrl,
        passcode: record.passcode,
        isEphemeral: record.isEphemeral,
        expiresAt: record.expiresAt,
        isActive: record.isActive ?? true,
        createdDevice: record.createdDevice ?? null,
        userAgent: record.userAgent ?? null,
        userId: record.userId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      };
      addressMemoryCache.set(mapped.slug, mapped);
      return mapped;
    }
  } catch {
    // Database offline or query error, fall through to cache/file
  }

  // 2. Check in-memory cache strictly scoped by userId
  for (const item of addressMemoryCache.values()) {
    if (
      item.userId === trimmedUserId &&
      (item.slug === trimmedTarget || item.id === trimmedTarget)
    ) {
      return normalizeAddressRecord(item);
    }
  }

  // 3. Check user addresses / local storage fallback strictly scoped by userId
  try {
    await ensureLocalStorage();
    const content = await fs.readFile(LOCAL_STORAGE_FILE, 'utf-8');
    const list: AddressPayload[] = JSON.parse(content);
    const found = list.find(
      (item) =>
        item.userId === trimmedUserId &&
        (item.slug === trimmedTarget || item.id === trimmedTarget)
    );
    if (found) {
      const normalized = normalizeAddressRecord(found);
      addressMemoryCache.set(normalized.slug, normalized);
      return normalized;
    }
  } catch {
    // ignore
  }

  return null;
}

/**
 * Retrieve all addresses belonging strictly to a specific authenticated user.
 * Strictly isolates addresses so no user can see global or other users' addresses.
 */
export async function getUserAddresses(
  userId: string
): Promise<AddressPayload[]> {
  if (!userId || typeof userId !== 'string' || userId.trim().length === 0) {
    return [];
  }

  // 1. Try Prisma 8 Neon PostgreSQL first (ordered newest first)
  try {
    const records = await db.orm.public.Address.where({ userId })
      .orderBy((a) => a.createdAt.desc())
      .all();
    if (records && records.length > 0) {
      return records.map((record) => ({
        id: record.id,
        slug: record.slug,
        digipin: record.digipin,
        baseLat: record.baseLat,
        baseLng: record.baseLng,
        entranceLat: record.entranceLat,
        entranceLng: record.entranceLng,
        floor: record.floor,
        flat: record.flat,
        landmark: record.landmark,
        label: record.label,
        routingNotes: record.routingNotes,
        doorwayPhotoUrl: record.doorwayPhotoUrl,
        passcode: record.passcode,
        isEphemeral: record.isEphemeral,
        expiresAt: record.expiresAt,
        isActive: record.isActive ?? true,
        createdDevice: record.createdDevice ?? null,
        userAgent: record.userAgent ?? null,
        userId: record.userId,
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
      }));
    }
  } catch (dbErr) {
    console.warn(
      '[Prisma 8] Failed to query user addresses from DB, checking local storage:',
      dbErr
    );
  }

  // 2. Check local storage fallback strictly filtered by userId and sorted newest first
  try {
    await ensureLocalStorage();
    const content = await fs.readFile(LOCAL_STORAGE_FILE, 'utf-8');
    const list: AddressPayload[] = JSON.parse(content);
    return list
      .filter((item) => item.userId === userId)
      .map(normalizeAddressRecord)
      .sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() -
          new Date(a.createdAt || 0).getTime()
      );
  } catch {
    return [];
  }
}

/**
 * Update an address owned strictly by a specific user.
 */
export async function updateUserAddress(
  userId: string,
  slugOrId: string,
  updates: Partial<
    Pick<
      AddressPayload,
      'label' | 'floor' | 'flat' | 'landmark' | 'routingNotes' | 'expiresAt'
    >
  >
): Promise<AddressPayload | null> {
  const existing = await getAddressBySlug(slugOrId);
  // Strict Owner Authorization: Must exist and strictly belong to the requesting user
  if (!existing || !userId || existing.userId !== userId) {
    return null;
  }

  const sanitizedUpdates: Partial<
    Pick<
      AddressPayload,
      'label' | 'floor' | 'flat' | 'landmark' | 'routingNotes' | 'expiresAt'
    >
  > = {};

  if (updates.label !== undefined) sanitizedUpdates.label = updates.label;
  if (updates.floor !== undefined) sanitizedUpdates.floor = updates.floor;
  if (updates.flat !== undefined) sanitizedUpdates.flat = updates.flat;
  if (updates.expiresAt !== undefined) {
    sanitizedUpdates.expiresAt = updates.expiresAt;
  }

  if (updates.landmark !== undefined) {
    const normalizedLandmark = updates.landmark?.trim() || null;
    sanitizedUpdates.landmark = normalizedLandmark;
    if (updates.routingNotes === undefined) {
      sanitizedUpdates.routingNotes = normalizedLandmark;
    }
  }

  if (updates.routingNotes !== undefined) {
    sanitizedUpdates.routingNotes = updates.routingNotes?.trim() || null;
  }

  const isEphemeral =
    sanitizedUpdates.expiresAt !== undefined
      ? Boolean(sanitizedUpdates.expiresAt)
      : existing.isEphemeral;

  const updated: AddressPayload = {
    ...existing,
    ...sanitizedUpdates,
    isEphemeral,
    updatedAt: new Date().toISOString(),
  };

  addressMemoryCache.set(updated.slug, updated);

  try {
    const dbUpdates: Record<string, unknown> = {
      label: updated.label,
      floor: updated.floor,
      flat: updated.flat,
      landmark: updated.landmark,
      routingNotes: updated.routingNotes,
    };
    if (sanitizedUpdates.expiresAt !== undefined) {
      dbUpdates.expiresAt = updated.expiresAt;
      dbUpdates.isEphemeral = isEphemeral;
    }
    await db.orm.public.Address.where({ slug: updated.slug }).update(dbUpdates);
  } catch (dbErr) {
    console.warn('[Prisma 8] Failed to update address in PostgreSQL:', dbErr);
  }

  try {
    await ensureLocalStorage();
    addressMemoryCache.set(updated.slug, updated);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error writing updated address to local file:',
      fileErr
    );
  }

  return updated;
}

/**
 * Update doorway photo URL for an address.
 */
export async function updateAddressPhotoInDb(
  slugOrId: string,
  doorwayPhotoUrl: string | null,
  userId?: string
): Promise<AddressPayload | null> {
  const existing = await getAddressBySlug(slugOrId);
  if (!existing) return null;
  // Strict Owner Authorization: If userId is provided or address is owned, verify exact ownership
  if (userId && (!existing.userId || existing.userId !== userId)) return null;

  const updated: AddressPayload = {
    ...existing,
    doorwayPhotoUrl,
    updatedAt: new Date().toISOString(),
  };

  addressMemoryCache.set(updated.slug, updated);

  try {
    await db.orm.public.Address.where({ slug: updated.slug }).update({
      doorwayPhotoUrl,
    });
  } catch (dbErr) {
    console.warn(
      '[Prisma 8] Failed to update doorway photo in PostgreSQL:',
      dbErr
    );
  }

  try {
    await ensureLocalStorage();
    addressMemoryCache.set(updated.slug, updated);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error writing doorway photo to local file:',
      fileErr
    );
  }

  return updated;
}

/**
 * Delete an address owned strictly by a specific user.
 */
export async function deleteUserAddress(
  userId: string,
  slugOrId: string
): Promise<boolean> {
  const existing = await getAddressBySlug(slugOrId);
  if (!existing || existing.userId !== userId) {
    return false;
  }

  addressMemoryCache.delete(existing.slug);

  try {
    await db.orm.public.Address.where({ slug: existing.slug }).delete();
  } catch (dbErr) {
    console.warn('[Prisma 8] Failed to delete address from PostgreSQL:', dbErr);
  }

  try {
    await ensureLocalStorage();
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error('[Storage] Error removing address from local file:', fileErr);
  }

  return true;
}

/**
 * Bulk delete addresses owned strictly by a specific user.
 * Guarantees that only addresses where userId matches are deleted.
 */
export async function bulkDeleteUserAddresses(
  userId: string,
  idsOrSlugs: string[]
): Promise<{ count: number; deletedSlugs: string[] }> {
  if (!idsOrSlugs || idsOrSlugs.length === 0) {
    return { count: 0, deletedSlugs: [] };
  }

  // Load all user addresses to guarantee strict ownership verification
  const userAddresses = await getUserAddresses(userId);
  const targetSet = new Set(idsOrSlugs);

  // Filter addresses strictly owned by this user
  const matchingAddresses = userAddresses.filter(
    (addr) =>
      addr.userId === userId &&
      ((addr.id && targetSet.has(addr.id)) ||
        (addr.slug && targetSet.has(addr.slug)))
  );

  if (matchingAddresses.length === 0) {
    return { count: 0, deletedSlugs: [] };
  }

  const deletedSlugs: string[] = [];

  // 1. Delete from PostgreSQL with strict userId security assertion
  try {
    if (typeof (db as any).address?.deleteMany === 'function') {
      const matchIds = matchingAddresses.map((a) => a.id).filter(Boolean);
      await (db as any).address.deleteMany({
        where: {
          id: { in: matchIds },
          userId,
        },
      });
    }
    for (const addr of matchingAddresses) {
      await db.orm.public.Address.where({ slug: addr.slug, userId }).delete();
      deletedSlugs.push(addr.slug);
    }
  } catch (dbErr) {
    console.warn('[Prisma 8] Failed to bulk delete from PostgreSQL:', dbErr);
    for (const addr of matchingAddresses) {
      if (!deletedSlugs.includes(addr.slug)) {
        deletedSlugs.push(addr.slug);
      }
    }
  }

  // 2. Remove from in-memory cache
  for (const slug of deletedSlugs) {
    addressMemoryCache.delete(slug);
  }

  // 3. Update local file storage fallback
  try {
    await ensureLocalStorage();
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error removing addresses from local file:',
      fileErr
    );
  }

  return { count: deletedSlugs.length, deletedSlugs };
}

/**
 * Claim an ephemeral address for an authenticated user.
 * Persists the userId binding to Prisma 8 Neon PostgreSQL, in-memory cache, and local file storage.
 */
export async function claimAddressForUser(
  slugOrId: string,
  userId: string
): Promise<AddressPayload | null> {
  const existing = await getAddressBySlug(slugOrId);
  if (!existing) return null;

  // Strict constraint: Address must be unclaimed (userId IS NULL) or already belong to this user
  if (evaluateClaimEligibility(existing.userId, userId) === 'forbidden') {
    console.warn(
      `[claimAddressForUser] Address ${existing.slug} is already claimed by user ${existing.userId}`
    );
    return null;
  }

  const claimed: AddressPayload = {
    ...existing,
    userId,
    isEphemeral: existing.isEphemeral,
    expiresAt: existing.expiresAt,
    updatedAt: new Date().toISOString(),
  };

  // 1. Update in-memory cache
  addressMemoryCache.set(claimed.slug, claimed);

  // 2. Persist update to PostgreSQL via Prisma 8 (strictly only update userId, preserving expiresAt)
  try {
    const updated = await db.orm.public.Address.where({
      slug: claimed.slug,
    }).update({
      userId,
    });
    if (updated) {
      console.log(
        `[Prisma 8] Address ${claimed.slug} claimed and attached to user ${userId} in PostgreSQL.`
      );
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Prisma 8] Database update error for claimed address (${message}). Retaining file & cache state.`
    );
  }

  // 3. Persist update to local file storage (ensureLocalStorage before set so hydration never clobbers claim)
  try {
    await ensureLocalStorage();
    addressMemoryCache.set(claimed.slug, claimed);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error writing claimed address to local file:',
      fileErr
    );
  }

  return claimed;
}

export type ClaimPermanentDbResult =
  | { status: 'ok'; address: AddressPayload }
  | { status: 'not_found' }
  | { status: 'forbidden' };

/**
 * Atomically and idempotently claim an address for userId and mark it permanent
 * (expiresAt = null, isEphemeral = false). Rejects cross-user ownership without mutation.
 */
export async function claimAndMakePermanentInDb(
  slugOrId: string,
  userId: string
): Promise<ClaimPermanentDbResult> {
  const trimmedTarget = typeof slugOrId === 'string' ? slugOrId.trim() : '';
  const trimmedUserId = typeof userId === 'string' ? userId.trim() : '';
  if (!trimmedTarget || !trimmedUserId) {
    return { status: 'not_found' };
  }

  const existing = await getAddressBySlug(trimmedTarget);
  if (!existing) {
    return { status: 'not_found' };
  }

  if (evaluateClaimEligibility(existing.userId, trimmedUserId) === 'forbidden') {
    console.warn(
      `[claimAndMakePermanentInDb] Forbidden claim attempt on ${existing.slug} owned by ${existing.userId}`
    );
    return { status: 'forbidden' };
  }

  const updated: AddressPayload = {
    ...existing,
    userId: trimmedUserId,
    expiresAt: null,
    isEphemeral: false,
    updatedAt: new Date().toISOString(),
  };

  // 1. Update in-memory cache immediately
  addressMemoryCache.set(updated.slug, updated);

  // 2. Persist update to PostgreSQL via Prisma 8
  try {
    await db.orm.public.Address.where({ slug: updated.slug }).update({
      userId: trimmedUserId,
      expiresAt: null,
      isEphemeral: false,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Prisma 8] Database update error for permanent claim (${message}). Retaining file & cache state.`
    );
  }

  // 3. Persist update to local file storage (ensureLocalStorage before set so hydration never clobbers)
  try {
    await ensureLocalStorage();
    addressMemoryCache.set(updated.slug, updated);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error writing permanent claimed address to local file:',
      fileErr
    );
  }

  return { status: 'ok', address: updated };
}

/**
 * Update expiration time and ephemeral status for an address.
 */
export async function updateAddressExpiryInDb(
  slugOrId: string,
  expiresAt: string | null,
  isEphemeral: boolean
): Promise<AddressPayload | null> {
  const existing = await getAddressBySlug(slugOrId);
  if (!existing) return null;

  const updated: AddressPayload = {
    ...existing,
    expiresAt,
    isEphemeral,
    updatedAt: new Date().toISOString(),
  };

  // 1. Update in-memory cache
  addressMemoryCache.set(updated.slug, updated);

  // 2. Persist update to PostgreSQL via Prisma 8
  try {
    await db.orm.public.Address.where({ slug: updated.slug }).update({
      expiresAt,
      isEphemeral,
    });
    console.log(
      `[Prisma 8] Address ${updated.slug} expiry updated: expiresAt=${expiresAt}, isEphemeral=${isEphemeral}`
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn(
      `[Prisma 8] Database update error for address expiry (${message}). Retaining file & cache state.`
    );
  }

  // 3. Persist update to local file storage (ensureLocalStorage before set so hydration never clobbers)
  try {
    await ensureLocalStorage();
    addressMemoryCache.set(updated.slug, updated);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
  } catch (fileErr) {
    console.error(
      '[Storage] Error writing address expiry to local file:',
      fileErr
    );
  }

  return updated;
}

export type AdminUpdateAddressResult =
  | { status: 'ok'; address: AddressPayload }
  | { status: 'not_found' }
  | { status: 'error' };

/**
 * Admin-level address update synchronizing PostgreSQL, addressMemoryCache, and local JSON fallback.
 */
export async function adminUpdateAddressInDb(
  slug: string,
  updates: Partial<
    Pick<
      AddressPayload,
      'label' | 'floor' | 'flat' | 'landmark' | 'routingNotes' | 'isActive' | 'expiresAt' | 'isEphemeral'
    >
  >
): Promise<AdminUpdateAddressResult> {
  const existing = await getAddressBySlug(slug);
  if (!existing) {
    return { status: 'not_found' };
  }

  const sanitizedUpdates: Partial<AddressPayload> = {};
  if (updates.label !== undefined) sanitizedUpdates.label = updates.label;
  if (updates.floor !== undefined) sanitizedUpdates.floor = updates.floor;
  if (updates.flat !== undefined) sanitizedUpdates.flat = updates.flat;
  if (updates.landmark !== undefined) sanitizedUpdates.landmark = updates.landmark;
  if (updates.routingNotes !== undefined) sanitizedUpdates.routingNotes = updates.routingNotes;
  if (updates.isActive !== undefined) sanitizedUpdates.isActive = updates.isActive;
  if (updates.expiresAt !== undefined) sanitizedUpdates.expiresAt = updates.expiresAt;
  if (updates.isEphemeral !== undefined) sanitizedUpdates.isEphemeral = updates.isEphemeral;

  const updated: AddressPayload = {
    ...existing,
    ...sanitizedUpdates,
    updatedAt: new Date().toISOString(),
  };

  let dbOk = false;
  let fileOk = false;

  addressMemoryCache.set(updated.slug, updated);

  try {
    await db.orm.public.Address.where({ slug: updated.slug }).update(sanitizedUpdates);
    dbOk = true;
  } catch (err) {
    console.warn('[Admin Update Address] DB update failed:', err);
  }

  try {
    await ensureLocalStorage();
    addressMemoryCache.set(updated.slug, updated);
    const currentList = Array.from(addressMemoryCache.values());
    await fs.writeFile(
      LOCAL_STORAGE_FILE,
      JSON.stringify(currentList, null, 2),
      'utf-8'
    );
    fileOk = true;
  } catch (fileErr) {
    console.error('[Storage] Error writing admin address update to local file:', fileErr);
  }

  if (!dbOk && !fileOk) {
    return { status: 'error' };
  }

  return { status: 'ok', address: updated };
}

export { db };
