import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, renderHook, waitFor } from '@testing-library/react';
import { useAccess } from './useAccess';

const { auth, fetchAccess } = vi.hoisted(() => ({
  auth: { user: { id: 'alice' }, sessionReady: false },
  fetchAccess: vi.fn(),
}));
vi.mock('@/hooks/useAuth', () => ({ useAuth: () => auth }));
vi.mock('@/services/billing', () => ({
  fetchAccess,
  readCachedAccess: () => null,
  canUse: () => true,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

it('waits for the server session before checking access, then resumes for the same account', async () => {
  auth.sessionReady = false;
  fetchAccess.mockResolvedValue({ enabled: true });
  const { result, rerender } = renderHook(() => useAccess());
  expect(fetchAccess).not.toHaveBeenCalled();
  auth.sessionReady = true;
  rerender();
  await waitFor(() => expect(result.current.access).toEqual({ enabled: true }));
  expect(fetchAccess).toHaveBeenCalledExactlyOnceWith('alice');
});