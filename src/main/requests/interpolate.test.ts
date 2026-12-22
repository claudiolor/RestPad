import { describe, expect, it, vi } from 'vitest';
import type { Environment } from '../../shared/models';
import { SecretProviderRegistry } from '../secrets/registry';
import { environmentResolver, interpolate, MissingVariableError } from './interpolate';

const environment: Environment = {
  id: 'env',
  name: 'Test',
  variables: [
    { id: 'host', key: 'host', kind: 'text', value: 'example.test', enabled: true },
    { id: 'off', key: 'off', kind: 'text', value: 'unused', enabled: false },
    {
      id: 'secret',
      key: 'token',
      kind: 'secret',
      providerId: 'test',
      reference: 'ref://token',
      enabled: true,
    },
  ],
};

describe('interpolation', () => {
  it('replaces exact, repeated, multiple and whitespace-padded placeholders', async () => {
    const resolve = vi.fn(async (name: string) => `<${name}>`);
    await expect(
      interpolate('{{host}}/{{ host }}/{{token}}/{{host}}/literal {{broken', resolve),
    ).resolves.toBe('<host>/<host>/<token>/<host>/literal {{broken');
    expect(resolve).toHaveBeenCalledTimes(2);
  });

  it('leaves unmatched brace sequences literal', async () => {
    await expect(
      interpolate('{host} {{ host }} {{}} {{{host}}}', async (name) => name.toUpperCase()),
    ).resolves.toBe('{host} HOST {{}} {HOST}');
  });

  it('resolves environment text and secret values and caches per send', async () => {
    const registry = new SecretProviderRegistry();
    const secret = {
      id: 'test',
      label: 'Test',
      isAvailable: vi.fn(),
      resolve: vi.fn().mockResolvedValue('resolved'),
    };
    registry.register(secret);
    const resolve = environmentResolver(environment, registry);
    await expect(interpolate('https://{{host}}/{{token}}/{{token}}', resolve)).resolves.toBe(
      'https://example.test/resolved/resolved',
    );
    expect(secret.resolve).toHaveBeenCalledTimes(1);
  });

  it('fails missing and disabled variables', async () => {
    const resolve = environmentResolver(environment, new SecretProviderRegistry());
    await expect(resolve('absent')).rejects.toBeInstanceOf(MissingVariableError);
    await expect(resolve('off')).rejects.toThrow('missing or disabled');
  });
});
