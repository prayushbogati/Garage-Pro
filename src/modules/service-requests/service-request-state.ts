import { Role, ServiceRequestStatus } from '@prisma/client';

export function canTransition(
  role: Role,
  from: ServiceRequestStatus,
  to: ServiceRequestStatus,
): boolean {
  if (role === 'CUSTOMER') return from === 'PENDING' && to === 'CANCELLED';
  if (role === 'MECHANIC') {
    return (
      (from === 'APPROVED' && to === 'IN_PROGRESS') ||
      (from === 'IN_PROGRESS' && to === 'COMPLETED')
    );
  }
  if (role === 'ADMIN') {
    if (to === 'CANCELLED') return from !== 'COMPLETED' && from !== 'CANCELLED';
    return (
      (from === 'PENDING' && to === 'APPROVED') ||
      (from === 'APPROVED' && to === 'IN_PROGRESS') ||
      (from === 'IN_PROGRESS' && to === 'COMPLETED')
    );
  }
  return false;
}
