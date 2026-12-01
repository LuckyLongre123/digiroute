'use server';

import { getSession } from '@/lib/auth';
import { updateUserAddress } from '@/lib/prisma';
import { revalidatePath } from 'next/cache';

export interface UpdateAddressInput {
  slugOrId: string;
  label?: string;
  floor?: string;
  flat?: string;
  landmark?: string | null;
  routingNotes?: string | null;
  expiresAt?: string | null;
}

export async function updateAddressAction(input: UpdateAddressInput) {
  try {
    if (!input.slugOrId) {
      return { success: false, error: 'Missing address identifier.' };
    }

    const session = await getSession();
    if (!session?.user?.id) {
      return { success: false, error: 'Authentication required.' };
    }

    const normalizedLandmark =
      input.landmark !== undefined
        ? input.landmark?.trim() || null
        : undefined;
    const normalizedRoutingNotes =
      input.routingNotes !== undefined
        ? input.routingNotes?.trim() || null
        : normalizedLandmark;

    const updates: Parameters<typeof updateUserAddress>[2] = {};
    if (input.label !== undefined) updates.label = input.label;
    if (input.floor !== undefined) updates.floor = input.floor;
    if (input.flat !== undefined) updates.flat = input.flat;
    if (normalizedLandmark !== undefined) {
      updates.landmark = normalizedLandmark;
    }
    if (normalizedRoutingNotes !== undefined) {
      updates.routingNotes = normalizedRoutingNotes;
    }
    if (input.expiresAt !== undefined) updates.expiresAt = input.expiresAt;

    const updated = await updateUserAddress(
      session.user.id,
      input.slugOrId,
      updates
    );

    if (!updated) {
      return {
        success: false,
        error: 'Address not found or permission denied.',
      };
    }

    revalidatePath('/dashboard');
    revalidatePath('/dashboard', 'layout');
    revalidatePath(`/dashboard/address/${updated.slug}`);
    if (input.slugOrId !== updated.slug) {
      revalidatePath(`/dashboard/address/${input.slugOrId}`);
    }
    revalidatePath(`/dashboard/manage/${updated.slug}`);
    revalidatePath(`/a/${updated.slug}`);
    revalidatePath(`/api/address/${updated.slug}`);
    revalidatePath('/create/qr');
    revalidatePath('/admin/overview');
    return { success: true, address: updated };
  } catch (err) {
    console.error('[updateAddressAction] Error:', err);
    return { success: false, error: 'Failed to update address.' };
  }
}
