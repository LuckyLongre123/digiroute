import { NextRequest, NextResponse } from 'next/server';
import { getAddressBySlug } from '@/lib/prisma';
import {
  isAddressAvailable,
  UNAVAILABLE_ADDRESS_MESSAGE,
} from '@/lib/address/status';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const NO_STORE_HEADERS = {
  'Cache-Control': 'no-store, max-age=0',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await context.params;
    const trimmedSlug = typeof slug === 'string' ? slug.trim() : '';
    if (!trimmedSlug) {
      return NextResponse.json(
        { error: UNAVAILABLE_ADDRESS_MESSAGE },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    const address = await getAddressBySlug(trimmedSlug);
    if (!address || !isAddressAvailable(address)) {
      return NextResponse.json(
        { error: UNAVAILABLE_ADDRESS_MESSAGE },
        { status: 404, headers: NO_STORE_HEADERS }
      );
    }

    // 2. Critical Passcode Security: Do NOT return protected details before authorization
    const hasPasscode = Boolean(
      address.passcode && address.passcode.trim().length > 0
    );

    if (hasPasscode) {
      // Protected address: Omit doorway photo, unit, floor, landmark, instructions, and entrance coordinates.
      // The client receives only base geographic reference and isLocked state.
      return NextResponse.json(
        {
          address: {
            slug: address.slug,
            digipin: address.digipin,
            baseLat: address.baseLat,
            baseLng: address.baseLng,
            label: address.label,
            hasPasscode: true,
            isLocked: true,
            isEphemeral: address.isEphemeral,
            expiresAt: address.expiresAt,
          },
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Unprotected address: Return full safe address payload (internal/sensitive fields omitted)
    const {
      passcode: _passcode,
      userAgent: _userAgent,
      createdDevice: _createdDevice,
      isActive: _isActive,
      ...safeAddress
    } = address;

    return NextResponse.json(
      {
        address: {
          ...safeAddress,
          hasPasscode: false,
          isLocked: false,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err: unknown) {
    console.error('[api/address/[slug]] Route error:', err);
    return NextResponse.json(
      { error: UNAVAILABLE_ADDRESS_MESSAGE },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
