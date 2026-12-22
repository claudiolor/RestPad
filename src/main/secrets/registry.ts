import type { SecretProvider } from './types';

export class SecretProviderRegistry {
  private readonly providers = new Map<string, SecretProvider>();

  register(provider: SecretProvider): void {
    if (this.providers.has(provider.id))
      throw new Error(`Secret provider already registered: ${provider.id}`);
    this.providers.set(provider.id, provider);
  }

  get(providerId: string): SecretProvider {
    const provider = this.providers.get(providerId);
    if (!provider) throw new Error(`Unknown secret provider: ${providerId}`);
    return provider;
  }
}
