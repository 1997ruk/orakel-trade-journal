import { beforeEach, describe, expect, it, vi } from 'vitest';
import { deleteMyAccount } from './account';

const { rpc, list, remove, files } = vi.hoisted(() => ({
  rpc: vi.fn(), list: vi.fn(), remove: vi.fn(), files: [] as string[],
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc, storage: { from: () => ({ list, remove }) } } }));

beforeEach(() => {
  vi.resetAllMocks();
  files.length = 0;
  rpc.mockImplementation(async () => ({ error: files.length ? { message: 'screenshots_left' } : null }));
  list.mockImplementation(async (folder: string, { limit }: { limit: number }) => ({
    data: files.filter(f => f.startsWith(`${folder}/`)).slice(0, limit).map(f => ({ name: f.split('/')[1] })), error: null,
  }));
  remove.mockImplementation(async (paths: string[]) => {
    paths.forEach(p => files.splice(files.indexOf(p), 1));
    return { data: paths, error: null };
  });
});

describe('deleteMyAccount', () => {
  it('deletes every screenshot first, whatever their number', async () => {
    files.push(...Array.from({ length: 250 }, (_, i) => `alice/${i}.png`));
    await deleteMyAccount('alice');
    expect(files).toEqual([]);
    expect(rpc).toHaveBeenCalledTimes(2);
  });

  it('touches no screenshot when the account cannot be deleted', async () => {
    files.push('alice/1.png');
    rpc.mockResolvedValue({ error: { message: 'admin_account' } });
    await expect(deleteMyAccount('alice')).rejects.toMatchObject({ message: 'admin_account' });
    expect(files).toEqual(['alice/1.png']);
  });

  it('stops when the storage deletes nothing', async () => {
    files.push('alice/1.png');
    remove.mockResolvedValue({ data: [], error: null });
    await expect(deleteMyAccount('alice')).rejects.toThrow('screenshots_left');
    expect(rpc).toHaveBeenCalledTimes(1);
  });
});
