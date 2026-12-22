import type {
  AppSettings,
  AuthConfig,
  BodyConfig,
  BodyVersion,
  Collection,
  Environment,
  FolderNode,
  ImportKind,
  ImportResult,
  ProviderAvailability,
  RequestDefinition,
  SendRequestInput,
  SendRequestResult,
  WorkspaceSnapshot,
} from './models';

export interface RestClientApi {
  getWorkspace(): Promise<WorkspaceSnapshot>;
  createCollection(name: string): Promise<Collection>;
  createFolder(
    collectionId: string,
    parentFolderId: string | null,
    name: string,
  ): Promise<FolderNode>;
  createRequest(
    collectionId: string,
    parentFolderId: string | null,
    name: string,
  ): Promise<RequestDefinition>;
  renameCollection(collectionId: string, name: string): Promise<void>;
  updateParentAuth(collectionId: string, folderId: string | null, auth: AuthConfig): Promise<void>;
  renameNode(collectionId: string, nodeId: string, name: string): Promise<void>;
  deleteNode(collectionId: string, nodeId: string): Promise<void>;
  deleteCollection(collectionId: string): Promise<void>;
  saveRequest(collectionId: string, request: RequestDefinition): Promise<BodyVersion>;
  createEnvironment(name: string): Promise<Environment>;
  cloneEnvironment(environmentId: string): Promise<Environment>;
  updateEnvironment(environment: Environment): Promise<void>;
  deleteEnvironment(environmentId: string): Promise<void>;
  updateSettings(settings: AppSettings): Promise<void>;
  listBodyVersions(requestId: string): Promise<BodyVersion[]>;
  createNamedBodyVersion(requestId: string, name: string, body: BodyConfig): Promise<BodyVersion>;
  renameBodyVersion(requestId: string, versionId: string, name: string): Promise<void>;
  deleteBodyVersion(requestId: string, versionId: string): Promise<void>;
  importPostman(kind: ImportKind): Promise<ImportResult | null>;
  getProviderStatus(providerId: string): Promise<ProviderAvailability>;
  sendRequest(executionId: string, input: SendRequestInput): Promise<SendRequestResult>;
  cancelRequest(executionId: string): Promise<void>;
}

export const IpcChannels = {
  getWorkspace: 'workspace:get',
  createCollection: 'collections:create',
  createFolder: 'folders:create',
  createRequest: 'requests:create',
  renameCollection: 'collections:rename',
  updateParentAuth: 'parents:auth:update',
  renameNode: 'nodes:rename',
  deleteNode: 'nodes:delete',
  deleteCollection: 'collections:delete',
  saveRequest: 'requests:save',
  createEnvironment: 'environments:create',
  cloneEnvironment: 'environments:clone',
  updateEnvironment: 'environments:update',
  deleteEnvironment: 'environments:delete',
  updateSettings: 'settings:update',
  listBodyVersions: 'history:list',
  createNamedBodyVersion: 'history:create-named',
  renameBodyVersion: 'history:rename',
  deleteBodyVersion: 'history:delete',
  importPostman: 'postman:import',
  getProviderStatus: 'secrets:status',
  sendRequest: 'requests:send',
  cancelRequest: 'requests:cancel',
} as const;
