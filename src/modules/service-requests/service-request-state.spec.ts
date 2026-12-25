import { canTransition } from './service-request-state';

describe('Service request state machine', () => {
  it.each([
    ['CUSTOMER', 'PENDING', 'CANCELLED', true],
    ['CUSTOMER', 'APPROVED', 'CANCELLED', false],
    ['MECHANIC', 'APPROVED', 'IN_PROGRESS', true],
    ['MECHANIC', 'IN_PROGRESS', 'COMPLETED', true],
    ['MECHANIC', 'PENDING', 'APPROVED', false],
    ['ADMIN', 'PENDING', 'APPROVED', true],
    ['ADMIN', 'APPROVED', 'IN_PROGRESS', true],
    ['ADMIN', 'IN_PROGRESS', 'COMPLETED', true],
    ['ADMIN', 'COMPLETED', 'CANCELLED', false],
  ] as const)('%s can transition %s -> %s: %s', (role, from, to, expected) => {
    expect(canTransition(role, from, to)).toBe(expected);
  });
});
