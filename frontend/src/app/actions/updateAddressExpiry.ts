'use server';

import { revalidatePath } from 'next/cache';
import { getSession } from '@/lib/auth';
import { evaluateClaimEligibility } from '@/lib/address/ownership';
import {
  claimAndMakePermanentInDb,
  getAddressBySlug,
  updateAddressExpiryInDb,
} from '@/lib/prisma';

export async function updateAddressExpiry(
  addressId: string,
  expiryValue: string
) {
  try {
    if (!addressId || typeof addressId !== 'string' || !addressId.trim()) {
      return { success: false, error: 'Missing address identifier.' };
    }

    const existing = await getAddressBySlug(addressId.trim());
    if (!existing) {
      return { success: false, error: 'Address not found in database.' };
    }

    const session = await getSession();
    if (
      existing.userId &&
      (!session?.user?.id ||
        evaluateClaimEligibility(existing.userId, session.user.id) ===
          'forbidden')
    ) {
      return {
        success: false,
        status: 403,
        error: 'Forbidden: You do not own this address.',
      };
    }

    let expiresAt: string | null = null;
    let isEphemeral = true;
    const now = Date.now();

    const normalized = expiryValue.trim().toLowerCase();
    if (normalized.includes('1 hour') || normalized === '1h') {
      expiresAt = new Date(now + 60 * 60 * 1000).toISOString();
      isEphemeral = true;
    } else if (normalized.includes('12 hour') || normalized === '12h') {
      expiresAt = new Date(now + 12 * 60 * 60 * 1000).toISOString();
      isEphemeral = true;
    } else if (
      normalized.includes('24 hour') ||
      normalized === '24h' ||
      normalized.includes('1 day')
    ) {
      expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();
      isEphemeral = true;
    } else if (
      normalized.includes('7 day') ||
      normalized === '7d' ||
      normalized.includes('1 week')
    ) {
      expiresAt = new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString();
      isEphemeral = true;
    } else if (
      normalized.includes('never') ||
      normalized.includes('permanent')
    ) {
      expiresAt = null;
      isEphemeral = false;
    } else {
      // Default fallback: 24 hours
      expiresAt = new Date(now + 24 * 60 * 60 * 1000).toISOString();
      isEphemeral = true;
    }

    if (isEphemeral === false) {
      if (!session?.user?.id) {
        return {
          success: false,
          status: 401,
          requiresAuth: true,
          error: 'Authentication required to make an address permanent.',
        };
      }

      const claimResult = await claimAndMakePermanentInDb(
        existing.slug,
        session.user.id
      );
      if (claimResult.status === 'forbidden') {
        return {
          success: false,
          status: 403,
          error: 'Forbidden: You do not own this address.',
        };
      }
      if (claimResult.status === 'not_found') {
        return { success: false, error: 'Address not found in database.' };
      }

      const permanentAddress = claimResult.address;
      try {
        revalidatePath('/dashboard');
        revalidatePath('/dashboard', 'layout');
        revalidatePath(`/dashboard/address/${permanentAddress.slug}`);
        if (permanentAddress.id && permanentAddress.id !== permanentAddress.slug) {
          revalidatePath(`/dashboard/address/${permanentAddress.id}`);
        }
        revalidatePath(`/a/${permanentAddress.slug}`);
        revalidatePath('/create/success');
        revalidatePath('/create/qr');
        revalidatePath('/admin/overview');
      } catch {
        // Non-blocking cache revalidation
      }

      return {
        success: true,
        slug: permanentAddress.slug,
        expiresAt: permanentAddress.expiresAt,
        isEphemeral: permanentAddress.isEphemeral,
        label: expiryValue,
      };
    }

    const updated = await updateAddressExpiryInDb(
      existing.slug,
      expiresAt,
      isEphemeral
    );
    if (!updated) {
      return { success: false, error: 'Address not found in database.' };
    }

    try {
      revalidatePath('/dashboard');
      revalidatePath('/dashboard', 'layout');
      revalidatePath(`/dashboard/address/${updated.slug}`);
      if (updated.id && updated.id !== updated.slug) {
        revalidatePath(`/dashboard/address/${updated.id}`);
      }
      revalidatePath(`/a/${updated.slug}`);
      revalidatePath('/create/success');
      revalidatePath('/create/qr');
      revalidatePath('/admin/overview');
    } catch {
      // Non-blocking cache revalidation
    }

    return {
      success: true,
      slug: updated.slug,
      expiresAt: updated.expiresAt,
      isEphemeral: updated.isEphemeral,
      label: expiryValue,
    };
  } catch (err) {
    console.error('[updateAddressExpiry] Server action error:', err);
    return { success: false, error: 'Failed to update address expiry.' };
  }
}
