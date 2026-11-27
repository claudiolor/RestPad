import type { ProviderAvailability } from '../../shared/models';

export interface SecretProvider {
  readonly id: string;
  readonly label: string;
  isAvailable(): Promise<ProviderAvailability>;
  resolve(reference: string): Promise<string>;
}

export class SecretResolutionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SecretResolutionError';
  }
}
