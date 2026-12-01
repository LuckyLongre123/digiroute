export const dynamic = 'force-dynamic';

import { notFound, redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { getUserAddressBySlugOrId } from '@/lib/prisma';
import { EditMicroAddressView } from '@/components/dashboard/EditMicroAddressView';

interface AddressPageProps {
  params: Promise<{ id: string }>;
}

/**
 * /dashboard/address/[id] - Address Details and Edit Page
 */
export default async function AddressDetailPage({ params }: AddressPageProps) {
  const { id } = await params;
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/dashboard/address/${id}`)}`);
  }

  // Strictly scope lookup to (slug OR id) AND userId === session.user.id
  const addressRecord = await getUserAddressBySlugOrId(session.user.id, id);

  // Strict User Data Isolation: Ensure user strictly owns this address
  if (!addressRecord || addressRecord.userId !== session.user.id) {
    notFound();
  }

  const address = {
    id: addressRecord.id || addressRecord.slug,
    slug: addressRecord.slug,
    digipin: addressRecord.digipin,
    coordinates: `${addressRecord.baseLat.toFixed(4)}° N, ${addressRecord.baseLng.toFixed(4)}° E`,
    label: addressRecord.label || 'Home (Residence)',
    floor: addressRecord.floor || '',
    flat: addressRecord.flat || '',
    landmark: addressRecord.landmark || addressRecord.routingNotes || '',
    doorwayPhotoUrl: addressRecord.doorwayPhotoUrl || null,
    expiresAt: addressRecord.expiresAt || null,
    isEphemeral: addressRecord.isEphemeral,
  };

  return <EditMicroAddressView address={address} backHref="/dashboard" />;
}
