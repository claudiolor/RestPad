import type { RestClientApi } from '../shared/ipc';

declare global {
  interface Window {
    restClient: RestClientApi;
  }
}

export {};
