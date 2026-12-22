import { BrowserWindow, dialog, ipcMain } from 'electron';
import { readFile } from 'node:fs/promises';
import type {
  AppSettings,
  AuthConfig,
  BodyConfig,
  Environment,
  RequestDefinition,
  SendRequestInput,
  WorkspaceSnapshot,
} from '../shared/models';
import { createDefaultEnvironment, createDefaultRequest, newId } from '../shared/models';
import { IpcChannels } from '../shared/ipc';
import { BodyHistoryService } from './history/bodyHistoryService';
import { cloneEnvironment } from './environments/cloneEnvironment';
import { importPostmanCollection } from './importers/postmanCollection';
import { importPostmanEnvironment } from './importers/postmanEnvironment';
import { RequestController } from './requests/requestController';
import type { SecretProviderRegistry } from './secrets/registry';
import {
  appendNode,
  collectRequestIds,
  findRequest,
  removeNode,
  renameNode,
  replaceRequest,
  setParentAuth,
} from './store/collectionTree';
import type { WorkspaceStore } from './store/workspaceStore';

const nonEmptyName = (name: string, kind: string): string => {
  const result = name.trim();
  if (!result) throw new Error(`${kind} name is required.`);
  return result;
};

export function registerIpc(
  window: BrowserWindow,
  store: WorkspaceStore,
  history: BodyHistoryService,
  registry: SecretProviderRegistry,
  requests: RequestController,
): void {
  const handle = (
    channel: string,
    listener: (_event: Electron.IpcMainInvokeEvent, ...args: any[]) => unknown,
  ): void => {
    ipcMain.removeHandler(channel);
    ipcMain.handle(channel, listener);
  };
  handle(IpcChannels.getWorkspace, (): Promise<WorkspaceSnapshot> => store.load());
  handle(IpcChannels.createCollection, (_event, name: string) =>
    store.locked('collections', async () => {
      const collection = { id: newId(), name: nonEmptyName(name, 'Collection'), items: [] };
      await store.collections.update((collections) => [...collections, collection]);
      return collection;
    }),
  );
  handle(IpcChannels.renameCollection, (_event, collectionId: string, name: string) =>
    store.locked('collections', async () => {
      await store.collections.update((collections) =>
        collections.map((collection) =>
          collection.id === collectionId
            ? { ...collection, name: nonEmptyName(name, 'Collection') }
            : collection,
        ),
      );
    }),
  );
  handle(
    IpcChannels.updateParentAuth,
    (_event, collectionId: string, folderId: string | null, auth: AuthConfig) =>
      store.locked('collections', async () => {
        const collections = await store.collections.read();
        const collection = collections.find((candidate) => candidate.id === collectionId);
        if (!collection) throw new Error('Collection not found.');
        setParentAuth(collection, folderId, auth);
        await store.collections.write(collections);
      }),
  );
  handle(
    IpcChannels.createFolder,
    (_event, collectionId: string, parentFolderId: string | null, name: string) =>
      store.locked('collections', async () => {
        const collections = await store.collections.read();
        const collection = collections.find((candidate) => candidate.id === collectionId);
        if (!collection) throw new Error('Collection not found.');
        const folder = {
          id: newId(),
          kind: 'folder' as const,
          name: nonEmptyName(name, 'Folder'),
          items: [],
        };
        if (!appendNode(collection.items, parentFolderId, folder))
          throw new Error('Parent folder not found.');
        await store.collections.write(collections);
        return folder;
      }),
  );
  handle(
    IpcChannels.createRequest,
    (_event, collectionId: string, parentFolderId: string | null, name: string) =>
      store.locked('collections', async () => {
        const collections = await store.collections.read();
        const collection = collections.find((candidate) => candidate.id === collectionId);
        if (!collection) throw new Error('Collection not found.');
        const request = {
          ...createDefaultRequest(nonEmptyName(name, 'Request')),
          kind: 'request' as const,
        };
        if (!appendNode(collection.items, parentFolderId, request))
          throw new Error('Parent folder not found.');
        await store.collections.write(collections);
        return request;
      }),
  );
  handle(IpcChannels.renameNode, (_event, collectionId: string, nodeId: string, name: string) =>
    store.locked('collections', async () => {
      const collections = await store.collections.read();
      const collection = collections.find((candidate) => candidate.id === collectionId);
      if (!collection || !renameNode(collection.items, nodeId, nonEmptyName(name, 'Item')))
        throw new Error('Collection item not found.');
      await store.collections.write(collections);
    }),
  );
  handle(IpcChannels.deleteNode, async (_event, collectionId: string, nodeId: string) => {
    const removedRequestIds = await store.locked('collections', async () => {
      const collections = await store.collections.read();
      const collection = collections.find((candidate) => candidate.id === collectionId);
      if (!collection) throw new Error('Collection not found.');
      const removed = removeNode(collection.items, nodeId);
      if (!removed) throw new Error('Collection item not found.');
      await store.collections.write(collections);
      return removed.kind === 'request' ? [removed.id] : collectRequestIds(removed.items);
    });
    await Promise.all(
      removedRequestIds.map((requestId) => history.deleteRequestHistory(requestId)),
    );
  });
  handle(IpcChannels.deleteCollection, async (_event, collectionId: string) => {
    const requestIds = await store.locked('collections', async () => {
      const collections = await store.collections.read();
      const collection = collections.find((candidate) => candidate.id === collectionId);
      if (!collection) throw new Error('Collection not found.');
      await store.collections.write(
        collections.filter((candidate) => candidate.id !== collectionId),
      );
      return collectRequestIds(collection.items);
    });
    await Promise.all(requestIds.map((requestId) => history.deleteRequestHistory(requestId)));
  });
  handle(
    IpcChannels.saveRequest,
    async (_event, collectionId: string, request: RequestDefinition) =>
      store.locked(`save:${request.id}`, async () => {
        await store.locked('collections', async () => {
          const collections = await store.collections.read();
          const collection = collections.find((candidate) => candidate.id === collectionId);
          if (!collection || !replaceRequest(collection, request))
            throw new Error('Request not found.');
          await store.collections.write(collections);
        });
        return history.recordAutomatic(request.id, request.body);
      }),
  );
  handle(IpcChannels.createEnvironment, (_event, name: string) =>
    store.locked('environments', async () => {
      const environment = createDefaultEnvironment(nonEmptyName(name, 'Environment'));
      await store.environments.update((environments) => [...environments, environment]);
      const settings = await store.settings.read();
      if (!settings.activeEnvironmentId)
        await store.settings.write({ ...settings, activeEnvironmentId: environment.id });
      return environment;
    }),
  );
  handle(IpcChannels.cloneEnvironment, (_event, environmentId: string) =>
    store.locked('environments', async () => {
      const environments = await store.environments.read();
      const source = environments.find((environment) => environment.id === environmentId);
      if (!source) throw new Error('Environment not found.');
      const cloned = cloneEnvironment(source);
      await store.environments.write([...environments, cloned]);
      return cloned;
    }),
  );
  handle(IpcChannels.updateEnvironment, (_event, environment: Environment) =>
    store.locked('environments', async () => {
      await store.environments.update((environments) => {
        const index = environments.findIndex((candidate) => candidate.id === environment.id);
        if (index < 0) throw new Error('Environment not found.');
        const next = [...environments];
        next[index] = structuredClone(environment);
        return next;
      });
    }),
  );
  handle(IpcChannels.deleteEnvironment, async (_event, environmentId: string) => {
    await store.locked('environments', () =>
      store.environments.update((environments) =>
        environments.filter((environment) => environment.id !== environmentId),
      ),
    );
    const settings = await store.settings.read();
    if (settings.activeEnvironmentId === environmentId) {
      const environments = await store.environments.read();
      await store.settings.write({ ...settings, activeEnvironmentId: environments[0]?.id ?? null });
    }
  });
  handle(IpcChannels.updateSettings, async (_event, settings: AppSettings) => {
    if (
      !Number.isInteger(settings.automaticBodyVersionLimit) ||
      settings.automaticBodyVersionLimit < 0 ||
      settings.automaticBodyVersionLimit > 100
    )
      throw new Error('Version limit must be an integer from 0 to 100.');
    await store.settings.write(structuredClone(settings));
  });
  handle(IpcChannels.listBodyVersions, (_event, requestId: string) => history.list(requestId));
  handle(
    IpcChannels.createNamedBodyVersion,
    async (_event, requestId: string, name: string, body: BodyConfig) => {
      const collections = await store.collections.read();
      if (!collections.some((collection) => findRequest(collection, requestId)))
        throw new Error('Request not found.');
      return history.createNamed(requestId, name, body);
    },
  );
  handle(
    IpcChannels.renameBodyVersion,
    (_event, requestId: string, versionId: string, name: string) =>
      history.rename(requestId, versionId, name),
  );
  handle(IpcChannels.deleteBodyVersion, (_event, requestId: string, versionId: string) =>
    history.delete(requestId, versionId),
  );
  handle(IpcChannels.importPostman, async (_event, kind: 'auto' | 'collection' | 'environment') => {
    const selection = await dialog.showOpenDialog(window, {
      properties: ['openFile'],
      filters: [{ name: 'Postman JSON', extensions: ['json'] }],
    });
    const filePath = selection.filePaths[0];
    if (selection.canceled || !filePath) return null;
    let source: unknown;
    try {
      source = JSON.parse(await readFile(filePath, 'utf8'));
    } catch {
      throw new Error('The selected file is not valid JSON.');
    }
    if (kind === 'collection' || (kind === 'auto' && importPostmanLooksLikeCollection(source))) {
      const result = importPostmanCollection(source);
      await store.locked('collections', async () => {
        await store.collections.update((collections) => [...collections, result.collection]);
      });
      return {
        collectionIds: [result.collection.id],
        environmentIds: [],
        warnings: result.warnings,
      };
    }
    const result = importPostmanEnvironment(source);
    await store.locked('environments', async () => {
      await store.environments.update((environments) => [...environments, result.environment]);
    });
    const settings = await store.settings.read();
    if (!settings.activeEnvironmentId)
      await store.settings.write({ ...settings, activeEnvironmentId: result.environment.id });
    return {
      collectionIds: [],
      environmentIds: [result.environment.id],
      warnings: result.warnings,
    };
  });
  handle(IpcChannels.getProviderStatus, (_event, providerId: string) =>
    registry.get(providerId).isAvailable(),
  );
  handle(IpcChannels.sendRequest, (_event, executionId: string, input: SendRequestInput) =>
    requests.send(executionId, input),
  );
  handle(IpcChannels.cancelRequest, (_event, executionId: string) => requests.cancel(executionId));
}

function importPostmanLooksLikeCollection(source: unknown): boolean {
  return typeof source === 'object' && source !== null && 'info' in source && 'item' in source;
}
