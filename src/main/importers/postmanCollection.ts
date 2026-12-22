import type {
  AuthConfig,
  BodyConfig,
  Collection,
  CollectionNode,
  FolderNode,
  HttpMethod,
  KeyValueEntry,
  RequestNode,
} from '../../shared/models';
import { createKeyValue, newId } from '../../shared/models';
import { formatWarnings, record, stringValue, type ImportWarning } from './importTypes';

const HTTP_METHODS: HttpMethod[] = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'];

function authAttributes(value: unknown): Map<string, string> {
  const result = new Map<string, string>();
  if (!Array.isArray(value)) return result;
  for (const candidate of value) {
    const entry = record(candidate);
    if (entry && typeof entry.key === 'string') result.set(entry.key, stringValue(entry.value));
  }
  return result;
}

function importAuth(
  value: unknown,
  itemName: string,
  warnings: ImportWarning[],
  inheritedByDefault = true,
): AuthConfig | undefined {
  const auth = record(value);
  if (!auth) return inheritedByDefault ? { type: 'inherit' } : undefined;
  const authType = typeof auth.type === 'string' ? auth.type : 'unknown';
  const parameters = authAttributes(auth[authType]);
  switch (authType) {
    case 'noauth':
      return { type: 'none' };
    case 'inherit':
      return { type: 'inherit' };
    case 'basic':
      return {
        type: 'basic',
        username: parameters.get('username') ?? '',
        password: parameters.get('password') ?? '',
      };
    case 'bearer':
      return { type: 'bearer', token: parameters.get('token') ?? '' };
    case 'apikey':
      return {
        type: 'apiKey',
        key: parameters.get('key') ?? '',
        value: parameters.get('value') ?? '',
        in: parameters.get('in') === 'query' ? 'query' : 'header',
      };
    default:
      warnings.push({
        item: itemName,
        message: `Unsupported auth type “${authType}” was imported as No Auth.`,
      });
      return { type: 'none' };
  }
}

function importKeyValues(value: unknown): KeyValueEntry[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((candidate) => {
    const entry = record(candidate);
    if (!entry) return [];
    return [
      createKeyValue({
        key: stringValue(entry.key),
        value: stringValue(entry.value),
        enabled: entry.disabled !== true,
      }),
    ];
  });
}

function importUrl(value: unknown): { raw: string; query: KeyValueEntry[] } {
  if (typeof value === 'string') return { raw: value, query: [] };
  const url = record(value);
  if (!url) return { raw: '', query: [] };
  if (typeof url.raw === 'string') return { raw: url.raw, query: importKeyValues(url.query) };
  const protocol = stringValue(url.protocol, 'http');
  const host = Array.isArray(url.host) ? url.host.map(String).join('.') : stringValue(url.host);
  const route = Array.isArray(url.path) ? url.path.map(String).join('/') : stringValue(url.path);
  return {
    raw: `${protocol}://${host}${route ? `/${route.replace(/^\//, '')}` : ''}`,
    query: importKeyValues(url.query),
  };
}

function importBody(value: unknown, itemName: string, warnings: ImportWarning[]): BodyConfig {
  const body = record(value);
  if (!body || body.mode === undefined) return { kind: 'none' };
  if (body.mode === 'raw') {
    const options = record(body.options);
    const raw = record(options?.raw);
    return {
      kind: 'raw',
      content: stringValue(body.raw),
      language: raw?.language === 'json' ? 'json' : 'text',
    };
  }
  if (body.mode === 'urlencoded')
    return { kind: 'urlencoded', entries: importKeyValues(body.urlencoded) };
  if (body.mode === 'formdata') {
    const entries = Array.isArray(body.formdata)
      ? body.formdata.flatMap((candidate) => {
          const entry = record(candidate);
          if (!entry) return [];
          if (entry.type === 'file') {
            warnings.push({
              item: itemName,
              message: `File form field “${stringValue(entry.key)}” was imported as text without a file attachment.`,
            });
          }
          return [
            createKeyValue({
              key: stringValue(entry.key),
              value: entry.type === 'file' ? '' : stringValue(entry.value),
              enabled: entry.disabled !== true,
            }),
          ];
        })
      : [];
    return { kind: 'formData', entries };
  }
  warnings.push({
    item: itemName,
    message: `Unsupported body mode “${stringValue(body.mode, 'unknown')}” was imported as No Body.`,
  });
  return { kind: 'none' };
}

function importRequest(
  value: unknown,
  name: string,
  inheritedFolderAuth: AuthConfig | undefined,
  warnings: ImportWarning[],
): RequestNode {
  const request = record(value) ?? {};
  const url = importUrl(request.url);
  const method = stringValue(request.method, 'GET').toUpperCase() as HttpMethod;
  if (!HTTP_METHODS.includes(method))
    warnings.push({ item: name, message: `Unsupported method “${method}” was imported as GET.` });
  if (Array.isArray(request.event) && request.event.length > 0)
    warnings.push({ item: name, message: 'Postman event scripts were ignored.' });
  return {
    id: newId(),
    kind: 'request',
    name,
    method: HTTP_METHODS.includes(method) ? method : 'GET',
    url: url.raw,
    query: url.query,
    headers: importKeyValues(request.header),
    auth: importAuth(request.auth, name, warnings) ?? inheritedFolderAuth ?? { type: 'inherit' },
    body: importBody(request.body, name, warnings),
  };
}

function importItems(
  value: unknown[],
  inheritedAuth: AuthConfig | undefined,
  warnings: ImportWarning[],
): CollectionNode[] {
  return value.flatMap<CollectionNode>((candidate) => {
    const item = record(candidate);
    if (!item) return [];
    const name = stringValue(item.name, 'Unnamed');
    if (Array.isArray(item.event) && item.event.length > 0)
      warnings.push({ item: name, message: 'Postman event scripts were ignored.' });
    if (Array.isArray(item.item)) {
      const declaredAuth =
        item.auth === undefined ? undefined : importAuth(item.auth, name, warnings, false);
      const folder: FolderNode = {
        id: newId(),
        kind: 'folder',
        name,
        items: importItems(item.item, declaredAuth ?? inheritedAuth, warnings),
      };
      if (declaredAuth) folder.auth = declaredAuth;
      return [folder];
    }
    return [importRequest(item.request, name, inheritedAuth, warnings)];
  });
}

export function importPostmanCollection(source: unknown): {
  collection: Collection;
  warnings: string[];
} {
  const root = record(source);
  const info = record(root?.info);
  const schema = stringValue(info?.schema);
  if (
    !root ||
    !info ||
    typeof info.name !== 'string' ||
    !Array.isArray(root.item) ||
    !/\/v2\.[01]\.0\//.test(schema)
  ) {
    throw new Error('Expected a Postman Collection v2.0 or v2.1 JSON document.');
  }
  const warnings: ImportWarning[] = [];
  if (Array.isArray(root.event) && root.event.length > 0)
    warnings.push({ item: info.name, message: 'Collection event scripts were ignored.' });
  if (Array.isArray(root.variable) && root.variable.length > 0)
    warnings.push({
      item: info.name,
      message: 'Collection variables were not imported; use an environment instead.',
    });
  const collection: Collection = {
    id: newId(),
    name: info.name,
    items: importItems(root.item, undefined, warnings),
  };
  const collectionAuth = importAuth(root.auth, info.name, warnings, false);
  if (collectionAuth) collection.auth = collectionAuth;
  return { collection, warnings: formatWarnings(warnings) };
}
