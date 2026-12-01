'use server';

import { getSession } from '@/lib/auth';
import {
  claimAddressForUser,
  claimAndMakePermanentInDb,
  type AddressPayload,
} from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

export interface MakeAddressPermanentResult {
  success: boolean;
  status: number;
  requiresAuth?: boolean;
  forbidden?: boolean;
  address?: AddressPayload;
  error?: string;
}

/**
 * Claim an unassigned address for the currently authenticated user.
 * Strictly executes:
 * UPDATE MicroAddress SET userId = session.userId
 * WHERE id = addressId (strictly preserves existing expiresAt value)
 */
export async function claimAddress(addressId: string) {
  try {
    if (!addressId || typeof addressId !== 'string') {
      return { success: false, error: 'Missing address identifier.' };
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return {
        success: false,
        error: 'Authentication required to claim address.',
      };
    }

    let claimed = await claimAddressForUser(addressId, session.user.id);
    if (!claimed) {
      // Retry in case createAddress background action is completing persistence
      for (let i = 0; i < 3; i++) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        claimed = await claimAddressForUser(addressId, session.user.id);
        if (claimed) break;
      }
    }
    if (!claimed) {
      return {
        success: false,
        error: 'Address not found or already claimed by another account.',
      };
    }

    try {
      revalidatePath('/dashboard');
      revalidatePath('/dashboard', 'layout');
      revalidatePath(`/dashboard/address/${claimed.slug}`);
      if (claimed.id && claimed.id !== claimed.slug) {
        revalidatePath(`/dashboard/address/${claimed.id}`);
      }
      revalidatePath(`/a/${claimed.slug}`);
      revalidatePath('/create/success');
      revalidatePath('/create/qr');
      revalidatePath('/admin/overview');
    } catch {
      // Non-blocking cache revalidation
    }

    return { success: true, address: claimed };
  } catch (err) {
    console.error('[claimAddress] Error:', err);
    return { success: false, error: 'Failed to save address to account.' };
  }
}

/**
 * Atomically and idempotently claim ownership (if unowned) and mark an address permanent
 * (expiresAt = null, isEphemeral = false). Rejects cross-user ownership with 403.
 */
export async function makeAddressPermanentAction(
  slugOrId: string
): Promise<MakeAddressPermanentResult> {
  try {
    const trimmed = typeof slugOrId === 'string' ? slugOrId.trim() : '';
    if (!trimmed) {
      return {
        success: false,
        status: 400,
        error: 'Missing address identifier.',
      };
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return {
        success: false,
        status: 401,
        requiresAuth: true,
        error: 'Authentication required to make this address permanent.',
      };
    }

    let result = await claimAndMakePermanentInDb(trimmed, session.user.id);
    if (result.status === 'not_found') {
      // Retry in case createAddress background persistence is completing
      for (let i = 0; i < 3; i++) {
        await new Promise((resolve) => setTimeout(resolve, 400));
        result = await claimAndMakePermanentInDb(trimmed, session.user.id);
        if (result.status !== 'not_found') break;
      }
    }

    if (result.status === 'forbidden') {
      return {
        success: false,
        status: 403,
        forbidden: true,
        error: 'Forbidden: This address is already owned by another account.',
      };
    }

    if (result.status === 'not_found') {
      return {
        success: false,
        status: 404,
        error: 'Address not found.',
      };
    }

    try {
      revalidatePath('/dashboard');
      revalidatePath('/dashboard', 'layout');
      revalidatePath(`/dashboard/address/${result.address.slug}`);
      if (result.address.id && result.address.id !== result.address.slug) {
        revalidatePath(`/dashboard/address/${result.address.id}`);
      }
      revalidatePath(`/a/${result.address.slug}`);
      revalidatePath('/create/success');
      revalidatePath('/create/qr');
      revalidatePath('/admin/overview');
    } catch {
      // Non-blocking cache revalidation
    }

    return {
      success: true,
      status: 200,
      address: result.address,
    };
  } catch (err) {
    console.error('[makeAddressPermanentAction] Error:', err);
    return {
      success: false,
      status: 500,
      error: 'Failed to save permanent address.',
    };
  }
}

export async function claimGuestAddress(addressId: string) {
  return claimAddress(addressId);
}

export async function attachUserToAddress(addressId: string) {
  return claimAddress(addressId);
}

export async function claimAddressAction(slugOrId: string) {
  return claimAddress(slugOrId);
}
