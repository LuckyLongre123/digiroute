import { NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { getAdminSession } from '@/lib/adminAuth';
import { adminUpdateAddressInDb, type AddressPayload } from '@/lib/prisma';

/**
 * PATCH /api/admin/update-address
 * Body: { slug: string, updates: Partial<AddressFields> }
 * Updates editable address fields.
 */
export async function PATCH(request: Request) {
  const session = await getAdminSession();
  if (!session) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { slug, updates } = body;

    if (!slug || !updates) {
      return NextResponse.json(
        { error: 'slug and updates are required.' },
        { status: 400 }
      );
    }

    const sanitized: Partial<
      Pick<
        AddressPayload,
        | 'label'
        | 'floor'
        | 'flat'
        | 'landmark'
        | 'routingNotes'
        | 'isActive'
        | 'expiresAt'
        | 'isEphemeral'
      >
    > = {};

    if ('label' in updates) sanitized.label = updates.label ?? null;
    if ('floor' in updates) sanitized.floor = updates.floor ?? null;
    if ('flat' in updates) sanitized.flat = updates.flat ?? null;
    if ('landmark' in updates) sanitized.landmark = updates.landmark ?? null;
    if ('routingNotes' in updates) sanitized.routingNotes = updates.routingNotes ?? null;

    // Handle isActive toggle
    if (typeof updates.isActive === 'boolean') {
      sanitized.isActive = updates.isActive;
    }

    // Handle expiresAt and isEphemeral
    if ('expiresAt' in updates) {
      if (
        !updates.expiresAt ||
        updates.expiresAt === 'never' ||
        updates.expiresAt === 'null'
      ) {
        sanitized.expiresAt = null;
        sanitized.isEphemeral = false;
      } else {
        const d = new Date(updates.expiresAt);
        if (!isNaN(d.getTime())) {
          sanitized.expiresAt = d.toISOString();
          sanitized.isEphemeral = true;
        }
      }
    }

    const result = await adminUpdateAddressInDb(String(slug), sanitized);
    if (result.status === 'not_found') {
      return NextResponse.json({ error: 'Address not found.' }, { status: 404 });
    }
    if (result.status === 'error') {
      return NextResponse.json(
        { error: 'Failed to persist address update.' },
        { status: 500 }
      );
    }

    try {
      revalidatePath('/a/' + result.address.slug);
      revalidatePath('/api/address/' + result.address.slug);
      revalidatePath('/admin/overview');
      revalidatePath('/dashboard', 'layout');
    } catch {
      // Non-blocking revalidation
    }

    return NextResponse.json({ success: true, address: result.address });
  } catch (err) {
    console.error('[Admin Update Address] Error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
