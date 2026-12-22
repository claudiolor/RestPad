import type { ProviderAvailability } from '../../shared/models';
import { ONE_PASSWORD_PROVIDER_ID } from '../../shared/models';
import { SecretResolutionError, type SecretProvider } from './types';

export interface OnePasswordClient {
  secrets: { resolve(reference: string): Promise<string> };
}

export type OnePasswordClientFactory = (account: string) => Promise<OnePasswordClient>;

const defaultClientFactory: OnePasswordClientFactory = async (account) => {
  const sdk = await import('@1password/sdk');
  return sdk.createClient({
    auth: new sdk.DesktopAuth(account),
    integrationName: 'RestClientUI',
    integrationVersion: '0.1.0',
  });
};

const hasWords = (error: unknown, ...words: string[]): boolean => {
  const message = error instanceof Error ? error.message.toLowerCase() : '';
  return words.some((word) => message.includes(word));
};

export class OnePasswordSdkProvider implements SecretProvider {
  readonly id = ONE_PASSWORD_PROVIDER_ID;
  readonly label = '1Password';
  private clientPromise: Promise<OnePasswordClient> | undefined;
  private clientAccount: string | undefined;

  constructor(
    private readonly getAccount: () => Promise<string>,
    private readonly createClient: OnePasswordClientFactory = defaultClientFactory,
    private readonly probeSdk: () => Promise<void> = async () => {
      await import('@1password/sdk');
    },
  ) {}

  async isAvailable(): Promise<ProviderAvailability> {
    const account = (await this.getAccount()).trim();
    if (!account)
      return {
        available: false,
        configured: false,
        message: 'Set your 1Password account name or UUID in Settings.',
      };
    try {
      await this.probeSdk();
      return {
        available: true,
        configured: true,
        message: 'Configured. The 1Password desktop app will request authorization when needed.',
      };
    } catch {
      return {
        available: false,
        configured: true,
        message: 'The 1Password SDK could not be loaded. Reinstall the app and try again.',
      };
    }
  }

  async resolve(reference: string): Promise<string> {
    if (!/^op:\/\/[^/]+\/[^/]+\/.+/.test(reference))
      throw new SecretResolutionError(
        'Configure a valid 1Password reference in the form op://vault/item/field.',
      );
    try {
      return await (await this.getClient()).secrets.resolve(reference);
    } catch (error) {
      if (error instanceof SecretResolutionError) throw error;
      if (hasWords(error, 'not found', 'unavailable', 'desktop application')) {
        throw new SecretResolutionError(
          '1Password desktop integration is unavailable. Open 1Password and enable “Integrate with 1Password SDKs” in Developer settings.',
        );
      }
      if (hasWords(error, 'auth', 'denied', 'reject', 'permission')) {
        throw new SecretResolutionError(
          '1Password authorization was not granted. Approve this app in the 1Password desktop prompt and try again.',
        );
      }
      if (hasWords(error, 'locked', 'expired', 'session')) {
        throw new SecretResolutionError(
          'The 1Password session is locked or expired. Unlock 1Password and authorize this app again.',
        );
      }
      throw new SecretResolutionError(
        '1Password could not resolve the configured secret. Check the reference and your 1Password desktop app.',
      );
    }
  }

  private async getClient(): Promise<OnePasswordClient> {
    const account = (await this.getAccount()).trim();
    if (!account)
      throw new SecretResolutionError('Set your 1Password account name or UUID in Settings.');
    if (this.clientPromise && this.clientAccount === account) return this.clientPromise;
    this.clientAccount = account;
    this.clientPromise = this.createClient(account);
    try {
      return await this.clientPromise;
    } catch (error) {
      this.clientPromise = undefined;
      throw error;
    }
  }
}
