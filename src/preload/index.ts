import { contextBridge, ipcRenderer } from 'electron';
import type { RestClientApi } from '../shared/ipc';
import { IpcChannels } from '../shared/ipc';

const api: RestClientApi = {
  getWorkspace: () => ipcRenderer.invoke(IpcChannels.getWorkspace),
  createCollection: (name) => ipcRenderer.invoke(IpcChannels.createCollection, name),
  createFolder: (collectionId, parentFolderId, name) =>
    ipcRenderer.invoke(IpcChannels.createFolder, collectionId, parentFolderId, name),
  createRequest: (collectionId, parentFolderId, name) =>
    ipcRenderer.invoke(IpcChannels.createRequest, collectionId, parentFolderId, name),
  renameCollection: (collectionId, name) =>
    ipcRenderer.invoke(IpcChannels.renameCollection, collectionId, name),
  updateParentAuth: (collectionId, folderId, auth) =>
    ipcRenderer.invoke(IpcChannels.updateParentAuth, collectionId, folderId, auth),
  renameNode: (collectionId, nodeId, name) =>
    ipcRenderer.invoke(IpcChannels.renameNode, collectionId, nodeId, name),
  deleteNode: (collectionId, nodeId) =>
    ipcRenderer.invoke(IpcChannels.deleteNode, collectionId, nodeId),
  deleteCollection: (collectionId) =>
    ipcRenderer.invoke(IpcChannels.deleteCollection, collectionId),
  saveRequest: (collectionId, request) =>
    ipcRenderer.invoke(IpcChannels.saveRequest, collectionId, request),
  createEnvironment: (name) => ipcRenderer.invoke(IpcChannels.createEnvironment, name),
  cloneEnvironment: (environmentId) =>
    ipcRenderer.invoke(IpcChannels.cloneEnvironment, environmentId),
  updateEnvironment: (environment) =>
    ipcRenderer.invoke(IpcChannels.updateEnvironment, environment),
  deleteEnvironment: (environmentId) =>
    ipcRenderer.invoke(IpcChannels.deleteEnvironment, environmentId),
  updateSettings: (settings) => ipcRenderer.invoke(IpcChannels.updateSettings, settings),
  listBodyVersions: (requestId) => ipcRenderer.invoke(IpcChannels.listBodyVersions, requestId),
  createNamedBodyVersion: (requestId, name, body) =>
    ipcRenderer.invoke(IpcChannels.createNamedBodyVersion, requestId, name, body),
  renameBodyVersion: (requestId, versionId, name) =>
    ipcRenderer.invoke(IpcChannels.renameBodyVersion, requestId, versionId, name),
  deleteBodyVersion: (requestId, versionId) =>
    ipcRenderer.invoke(IpcChannels.deleteBodyVersion, requestId, versionId),
  importPostman: (kind) => ipcRenderer.invoke(IpcChannels.importPostman, kind),
  getProviderStatus: (providerId) => ipcRenderer.invoke(IpcChannels.getProviderStatus, providerId),
  sendRequest: (executionId, input) =>
    ipcRenderer.invoke(IpcChannels.sendRequest, executionId, input),
  cancelRequest: (executionId) => ipcRenderer.invoke(IpcChannels.cancelRequest, executionId),
};

contextBridge.exposeInMainWorld('restClient', api);
