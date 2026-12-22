import type { RestClientApi } from '../../../shared/ipc';

export function getClient(): RestClientApi {
  if (!window.restClient) throw new Error('The secure desktop bridge is unavailable.');
  return window.restClient;
}

export async function cloneEnvironment(environmentId: string) {
  const client = getClient();
  if (typeof client.cloneEnvironment !== 'function') {
    throw new Error(
      'Environment cloning needs the updated desktop bridge. Close and relaunch RestClientUI (and restart the development process if running npm run dev), then try again.',
    );
  }
  return client.cloneEnvironment(environmentId);
}
