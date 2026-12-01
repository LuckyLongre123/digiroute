export type ClaimEligibility = 'allow' | 'forbidden';

/**
 * Pure ownership check for claiming or mutating an address record.
 * Allows when the address is unowned (null/undefined) or already owned by the requesting user.
 */
export function evaluateClaimEligibility(
  existingUserId: string | null | undefined,
  sessionUserId: string
): ClaimEligibility {
  if (!sessionUserId || typeof sessionUserId !== 'string') {
    return 'forbidden';
  }
  if (existingUserId == null || existingUserId === '') {
    return 'allow';
  }
  return existingUserId === sessionUserId ? 'allow' : 'forbidden';
}
