import type {
  AuthConfig,
  Collection,
  CollectionNode,
  FolderNode,
  RequestDefinition,
  RequestNode,
} from '../../shared/models';

export function walkNodes(
  items: CollectionNode[],
  visit: (node: CollectionNode, parents: FolderNode[]) => void,
  parents: FolderNode[] = [],
): void {
  for (const node of items) {
    visit(node, parents);
    if (node.kind === 'folder') walkNodes(node.items, visit, [...parents, node]);
  }
}

export function findRequest(collection: Collection, requestId: string): RequestNode | undefined {
  let result: RequestNode | undefined;
  walkNodes(collection.items, (node) => {
    if (node.kind === 'request' && node.id === requestId) result = node;
  });
  return result;
}

export function collectRequestIds(items: CollectionNode[]): string[] {
  const ids: string[] = [];
  walkNodes(items, (node) => {
    if (node.kind === 'request') ids.push(node.id);
  });
  return ids;
}

export function appendNode(
  items: CollectionNode[],
  parentFolderId: string | null,
  node: CollectionNode,
): boolean {
  if (parentFolderId === null) {
    items.push(node);
    return true;
  }
  for (const candidate of items) {
    if (candidate.kind !== 'folder') continue;
    if (candidate.id === parentFolderId) {
      candidate.items.push(node);
      return true;
    }
    if (appendNode(candidate.items, parentFolderId, node)) return true;
  }
  return false;
}

export function renameNode(items: CollectionNode[], nodeId: string, name: string): boolean {
  for (const node of items) {
    if (node.id === nodeId) {
      node.name = name;
      return true;
    }
    if (node.kind === 'folder' && renameNode(node.items, nodeId, name)) return true;
  }
  return false;
}

export function removeNode(items: CollectionNode[], nodeId: string): CollectionNode | undefined {
  const index = items.findIndex((node) => node.id === nodeId);
  if (index >= 0) return items.splice(index, 1)[0];
  for (const node of items) {
    if (node.kind === 'folder') {
      const removed = removeNode(node.items, nodeId);
      if (removed) return removed;
    }
  }
  return undefined;
}

export function setParentAuth(
  collection: Collection,
  folderId: string | null,
  auth: AuthConfig,
): void {
  if (folderId === null) {
    if (auth.type === 'inherit')
      throw new Error('Collection authentication cannot inherit from a parent.');
    collection.auth = structuredClone(auth);
    return;
  }
  let found = false;
  walkNodes(collection.items, (node) => {
    if (node.kind === 'folder' && node.id === folderId) {
      node.auth = structuredClone(auth);
      found = true;
    }
  });
  if (!found) throw new Error('Folder not found.');
}

export function replaceRequest(collection: Collection, request: RequestDefinition): boolean {
  let replaced = false;
  walkNodes(collection.items, (node) => {
    if (node.kind === 'request' && node.id === request.id) {
      Object.assign(node, structuredClone(request), { kind: 'request' });
      replaced = true;
    }
  });
  return replaced;
}

export function effectiveAuth(
  collection: Collection,
  request: RequestDefinition,
): Exclude<AuthConfig, { type: 'inherit' }> {
  if (request.auth.type !== 'inherit') return request.auth;
  let parents: FolderNode[] = [];
  walkNodes(collection.items, (node, ancestors) => {
    if (node.id === request.id) parents = ancestors;
  });
  for (const folder of [...parents].reverse()) {
    if (folder.auth && folder.auth.type !== 'inherit') return folder.auth;
  }
  if (collection.auth && collection.auth.type !== 'inherit') return collection.auth;
  return { type: 'none' };
}
