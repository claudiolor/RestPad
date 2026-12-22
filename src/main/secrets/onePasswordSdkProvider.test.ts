import { describe, expect, it, vi } from 'vitest';
import { OnePasswordSdkProvider, type OnePasswordClientFactory } from './onePasswordSdkProvider';

const clientWith = (resolve: (reference: string) => Promise<string>) => ({ secrets: { resolve } });

describe('OnePasswordSdkProvider', () => {
  it('uses desktop account configuration, resolves references, and caches only the client', async () => {
    const resolve = vi.fn().mockResolvedValueOnce('first').mockResolvedValueOnce('second');
    const factory = vi.fn<OnePasswordClientFactory>().mockResolvedValue(clientWith(resolve));
    const provider = new OnePasswordSdkProvider(async () => 'Personal', factory);
    await expect(provider.isAvailable()).resolves.toMatchObject({
      available: true,
      configured: true,
    });
    await expect(provider.resolve('op://Vault/Item/token')).resolves.toBe('first');
    await expect(provider.resolve('op://Vault/Item/token')).resolves.toBe('second');
    expect(factory).toHaveBeenCalledTimes(1);
    expect(factory).toHaveBeenCalledWith('Personal');
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it('reports missing account configuration before SDK initialization', async () => {
    const factory = vi.fn<OnePasswordClientFactory>();
    const provider = new OnePasswordSdkProvider(async () => '', factory);
    await expect(provider.isAvailable()).resolves.toMatchObject({
      available: false,
      configured: false,
    });
    await expect(provider.resolve('op://Vault/Item/token')).rejects.toThrow('account name or UUID');
    expect(factory).not.toHaveBeenCalled();
  });

  it('rejects invalid references without SDK calls', async () => {
    const factory = vi.fn<OnePasswordClientFactory>();
    const provider = new OnePasswordSdkProvider(async () => 'Personal', factory);
    await expect(provider.resolve('token')).rejects.toThrow('op://vault/item/field');
    expect(factory).not.toHaveBeenCalled();
  });

  it.each([
    [new Error('desktop application not found'), 'desktop integration is unavailable'],
    [new Error('authorization denied'), 'authorization was not granted'],
    [new Error('session expired'), 'locked or expired'],
    [new Error('other SDK failure containing resolved-value-DO_NOT_EXPOSE'), 'could not resolve'],
  ])('redacts and maps SDK failures', async (failure, expected) => {
    const provider = new OnePasswordSdkProvider(
      async () => 'Personal',
      vi.fn().mockResolvedValue(clientWith(vi.fn().mockRejectedValue(failure))),
    );
    let message = '';
    try {
      await provider.resolve('op://Vault/Item/token');
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(expected);
    expect(message).not.toContain('DO_NOT_EXPOSE');
  });

  it('allows retry after initialization failure and recreates a client when account changes', async () => {
    const factory = vi
      .fn<OnePasswordClientFactory>()
      .mockRejectedValueOnce(new Error('unavailable'))
      .mockResolvedValue(clientWith(vi.fn().mockResolvedValue('resolved')));
    let account = 'One';
    const provider = new OnePasswordSdkProvider(async () => account, factory);
    await expect(provider.resolve('op://V/I/f')).rejects.toThrow();
    await expect(provider.resolve('op://V/I/f')).resolves.toBe('resolved');
    account = 'Two';
    await expect(provider.resolve('op://V/I/f')).resolves.toBe('resolved');
    expect(factory).toHaveBeenCalledTimes(3);
  });
});
