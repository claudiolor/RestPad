import type { RestClientApi } from '../../../shared/ipc';

export function getClient(): RestClientApi {
  if (!window.restClient) throw new Error('The secure desktop bridge is unavailable.');
  return window.restClient;
}
