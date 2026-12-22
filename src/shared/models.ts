export const DEFAULT_BODY_VERSION_LIMIT = 5;
export const ONE_PASSWORD_PROVIDER_ID = 'onepassword';

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface KeyValueEntry {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export type AuthConfig =
  | { type: 'inherit' }
  | { type: 'none' }
  | { type: 'basic'; username: string; password: string }
  | { type: 'bearer'; token: string }
  | { type: 'apiKey'; key: string; value: string; in: 'header' | 'query' };

export type BodyConfig =
  | { kind: 'none' }
  | { kind: 'raw'; content: string; language: 'text' | 'json' }
  | { kind: 'urlencoded'; entries: KeyValueEntry[] }
  | { kind: 'formData'; entries: KeyValueEntry[] };

export interface RequestDefinition {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  query: KeyValueEntry[];
  headers: KeyValueEntry[];
  auth: AuthConfig;
  body: BodyConfig;
}

export interface FolderNode {
  id: string;
  kind: 'folder';
  name: string;
  auth?: AuthConfig;
  items: CollectionNode[];
}

export interface RequestNode extends RequestDefinition {
  kind: 'request';
}

export type CollectionNode = FolderNode | RequestNode;

export interface Collection {
  id: string;
  name: string;
  auth?: AuthConfig;
  items: CollectionNode[];
}

interface EnvironmentVariableBase {
  id: string;
  key: string;
  enabled: boolean;
}

export interface TextEnvironmentVariable extends EnvironmentVariableBase {
  kind: 'text';
  value: string;
}

export interface SecretEnvironmentVariable extends EnvironmentVariableBase {
  kind: 'secret';
  providerId: string;
  reference: string;
}

export type EnvironmentVariable = TextEnvironmentVariable | SecretEnvironmentVariable;

export interface Environment {
  id: string;
  name: string;
  variables: EnvironmentVariable[];
}

export interface BodyVersion {
  id: string;
  requestId: string;
  body: BodyConfig;
  createdAt: string;
  name: string | null;
}

export interface AppSettings {
  activeEnvironmentId: string | null;
  automaticBodyVersionLimit: number;
  onePasswordAccount: string;
}

export interface WorkspaceSnapshot {
  collections: Collection[];
  environments: Environment[];
  settings: AppSettings;
}

export interface ProviderAvailability {
  available: boolean;
  configured: boolean;
  message: string;
}

export interface ResponseHeader {
  key: string;
  value: string;
}

export interface HttpSuccess {
  ok: true;
  status: number;
  statusText: string;
  headers: ResponseHeader[];
  body: string;
  isJson: boolean;
  durationMs: number;
  byteCount: number;
  finalUrl: string;
}

export interface HttpFailure {
  ok: false;
  error: string;
  code:
    | 'INVALID_URL'
    | 'INVALID_BODY'
    | 'MISSING_VARIABLE'
    | 'SECRET_ERROR'
    | 'CANCELLED'
    | 'NETWORK_ERROR';
}

export type SendRequestResult = HttpSuccess | HttpFailure;

export interface SendRequestInput {
  collectionId: string;
  request: RequestDefinition;
  environmentId: string | null;
}

export interface ImportResult {
  collectionIds: string[];
  environmentIds: string[];
  warnings: string[];
}

export type ImportKind = 'auto' | 'collection' | 'environment';

export const newId = (): string => crypto.randomUUID();

export const createKeyValue = (overrides: Partial<KeyValueEntry> = {}): KeyValueEntry => ({
  id: newId(),
  key: '',
  value: '',
  enabled: true,
  ...overrides,
});

export const createDefaultRequest = (name = 'New request'): RequestDefinition => ({
  id: newId(),
  name,
  method: 'GET',
  url: '',
  query: [],
  headers: [],
  auth: { type: 'inherit' },
  body: { kind: 'raw', content: '', language: 'json' },
});

export const createDefaultEnvironment = (name = 'New environment'): Environment => ({
  id: newId(),
  name,
  variables: [],
});

export const defaultSettings = (): AppSettings => ({
  activeEnvironmentId: null,
  automaticBodyVersionLimit: DEFAULT_BODY_VERSION_LIMIT,
  onePasswordAccount: '',
});
