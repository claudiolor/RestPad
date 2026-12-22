import type { Collection, Environment, RequestDefinition } from '../../shared/models';
import type { SecretProviderRegistry } from '../secrets/registry';
import { effectiveAuth } from '../store/collectionTree';
import { strictJsonForRequest, withoutJsonComments } from './jsonBody';
import { environmentResolver, interpolate } from './interpolate';

export interface ResolvedRequest {
  method: string;
  url: URL;
  headers: Record<string, string>;
  body?: string | URLSearchParams | FormData;
}

export async function resolveRequest(
  collection: Collection,
  request: RequestDefinition,
  environment: Environment | null,
  registry: SecretProviderRegistry,
): Promise<ResolvedRequest> {
  const resolve = environmentResolver(environment, registry);
  const replace = (value: string) => interpolate(value, resolve);
  const url = new URL(await replace(request.url));
  if (url.protocol !== 'http:' && url.protocol !== 'https:')
    throw new Error('Only HTTP and HTTPS request URLs are supported.');
  if (request.query.length > 0) url.search = '';
  const headers: Record<string, string> = {};
  for (const entry of request.headers) {
    if (!entry.enabled || !entry.key) continue;
    headers[await replace(entry.key)] = await replace(entry.value);
  }
  for (const entry of request.query) {
    if (!entry.enabled || !entry.key) continue;
    url.searchParams.append(await replace(entry.key), await replace(entry.value));
  }

  const auth = effectiveAuth(collection, request);
  if (auth.type === 'basic') {
    const credentials = `${await replace(auth.username)}:${await replace(auth.password)}`;
    headers.Authorization = `Basic ${Buffer.from(credentials, 'utf8').toString('base64')}`;
  } else if (auth.type === 'bearer') {
    headers.Authorization = `Bearer ${await replace(auth.token)}`;
  } else if (auth.type === 'apiKey') {
    const key = await replace(auth.key);
    const value = await replace(auth.value);
    if (auth.in === 'query') url.searchParams.set(key, value);
    else headers[key] = value;
  }

  let body: ResolvedRequest['body'];
  if (request.body.kind === 'raw' && request.method !== 'GET' && request.method !== 'HEAD') {
    const source =
      request.body.language === 'json'
        ? withoutJsonComments(request.body.content)
        : request.body.content;
    const interpolated = await replace(source);
    body = request.body.language === 'json' ? strictJsonForRequest(interpolated) : interpolated;
    if (
      request.body.language === 'json' &&
      !Object.keys(headers).some((key) => key.toLowerCase() === 'content-type')
    ) {
      headers['Content-Type'] = 'application/json';
    }
  } else if (
    request.body.kind === 'urlencoded' &&
    request.method !== 'GET' &&
    request.method !== 'HEAD'
  ) {
    body = new URLSearchParams();
    for (const entry of request.body.entries) {
      if (entry.enabled && entry.key)
        body.append(await replace(entry.key), await replace(entry.value));
    }
    headers['Content-Type'] = 'application/x-www-form-urlencoded;charset=UTF-8';
  } else if (
    request.body.kind === 'formData' &&
    request.method !== 'GET' &&
    request.method !== 'HEAD'
  ) {
    const form = new FormData();
    for (const entry of request.body.entries) {
      if (entry.enabled && entry.key)
        form.append(await replace(entry.key), await replace(entry.value));
    }
    body = form;
  }
  return { method: request.method, url, headers, ...(body === undefined ? {} : { body }) };
}
