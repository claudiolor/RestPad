import type { SendRequestInput, SendRequestResult } from '../../shared/models';
import type { SecretProviderRegistry } from '../secrets/registry';
import { MissingVariableError } from './interpolate';
import { SecretResolutionError } from '../secrets/types';
import type { WorkspaceStore } from '../store/workspaceStore';
import { executeHttpRequest } from './httpClient';
import { InvalidJsonBodyError } from './jsonBody';
import { resolveRequest } from './resolveRequest';

export class RequestController {
  private readonly requests = new Map<string, AbortController>();

  constructor(
    private readonly store: WorkspaceStore,
    private readonly registry: SecretProviderRegistry,
  ) {}

  cancel(executionId: string): void {
    this.requests.get(executionId)?.abort();
  }

  async send(executionId: string, input: SendRequestInput): Promise<SendRequestResult> {
    const abortController = new AbortController();
    this.requests.set(executionId, abortController);
    try {
      const [collections, environments] = await Promise.all([
        this.store.collections.read(),
        this.store.environments.read(),
      ]);
      const collection = collections.find((candidate) => candidate.id === input.collectionId);
      if (!collection)
        return {
          ok: false,
          code: 'NETWORK_ERROR',
          error: 'The request collection no longer exists.',
        };
      const environment =
        environments.find((candidate) => candidate.id === input.environmentId) ?? null;
      const resolved = await resolveRequest(collection, input.request, environment, this.registry);
      if (abortController.signal.aborted)
        return { ok: false, code: 'CANCELLED', error: 'Request cancelled.' };
      return await executeHttpRequest(resolved, abortController.signal);
    } catch (error) {
      if (abortController.signal.aborted)
        return { ok: false, code: 'CANCELLED', error: 'Request cancelled.' };
      if (error instanceof MissingVariableError)
        return { ok: false, code: 'MISSING_VARIABLE', error: error.message };
      if (error instanceof InvalidJsonBodyError)
        return { ok: false, code: 'INVALID_BODY', error: error.message };
      if (
        error instanceof SecretResolutionError ||
        (error instanceof Error && error.message.startsWith('Unknown secret provider'))
      ) {
        return { ok: false, code: 'SECRET_ERROR', error: error.message };
      }
      if (
        error instanceof TypeError ||
        (error instanceof Error && error.message.startsWith('Only HTTP'))
      ) {
        return {
          ok: false,
          code: 'INVALID_URL',
          error: 'Enter a valid HTTP or HTTPS URL after environment substitution.',
        };
      }
      return {
        ok: false,
        code: 'NETWORK_ERROR',
        error: error instanceof Error ? error.message : 'The request could not be sent.',
      };
    } finally {
      this.requests.delete(executionId);
    }
  }
}
