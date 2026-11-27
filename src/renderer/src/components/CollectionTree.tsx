import type { Collection, CollectionNode, FolderNode } from '../../../shared/models';

interface TreeProps {
  collections: Collection[];
  selectedRequestId: string | null;
  onSelect(requestId: string): void;
  onCreateCollection(): void;
  onRenameCollection(collectionId: string, name: string): void;
  onDeleteCollection(collectionId: string): void;
  onEditAuth(collectionId: string, parent: Collection | FolderNode): void;
  onCreateRequest(collectionId: string, folderId: string | null): void;
  onCreateFolder(collectionId: string, folderId: string | null): void;
  onRenameNode(collectionId: string, node: CollectionNode): void;
  onDeleteNode(collectionId: string, node: CollectionNode): void;
}

export function CollectionTree(props: TreeProps) {
  return <div className="collection-tree">{props.collections.map((collection) => <details className="collection-group" open key={collection.id}>
    <summary><span className="chevron">›</span><span className="collection-name" title={collection.name}>{collection.name}</span><span className="tree-actions">
      <button title="Add request" aria-label={`Add request to ${collection.name}`} onClick={(event) => { event.preventDefault(); props.onCreateRequest(collection.id, null); }}>+</button>
      <button title="Edit authentication" aria-label={`Edit authentication for ${collection.name}`} onClick={(event) => { event.preventDefault(); props.onEditAuth(collection.id, collection); }}>⚿</button>
      <button title="Add folder" aria-label={`Add folder to ${collection.name}`} onClick={(event) => { event.preventDefault(); props.onCreateFolder(collection.id, null); }}>▧</button>
      <button title="Rename collection" aria-label={`Rename ${collection.name}`} onClick={(event) => { event.preventDefault(); props.onRenameCollection(collection.id, collection.name); }}>✎</button>
      <button className="danger-ghost" title="Delete collection" aria-label={`Delete ${collection.name}`} onClick={(event) => { event.preventDefault(); props.onDeleteCollection(collection.id); }}>×</button>
    </span></summary>
    <NodeList nodes={collection.items} collection={collection} depth={0} {...props} />
  </details>)}{props.collections.length === 0 && <div className="empty-sidebar"><p>No collections yet.</p><button className="secondary-button" onClick={props.onCreateCollection}>Create your first collection</button></div>}</div>;
}

function NodeList({ nodes, collection, depth, ...props }: TreeProps & { nodes: CollectionNode[]; collection: Collection; depth: number }) {
  return <div>{nodes.map((node) => node.kind === 'folder' ? <FolderItem key={node.id} node={node} collection={collection} depth={depth} {...props} /> : <div className={`request-tree-row${props.selectedRequestId === node.id ? ' selected' : ''}`} style={{ paddingLeft: `${18 + depth * 14}px` }} key={node.id}>
    <button className="request-select" onClick={() => props.onSelect(node.id)} title={node.name}><span className={`method-label method-${node.method.toLowerCase()}`}>{node.method.slice(0, 3)}</span><span>{node.name}</span></button>
    <span className="tree-actions"><button aria-label={`Rename ${node.name}`} onClick={() => props.onRenameNode(collection.id, node)}>✎</button><button className="danger-ghost" aria-label={`Delete ${node.name}`} onClick={() => props.onDeleteNode(collection.id, node)}>×</button></span>
  </div>)}</div>;
}

function FolderItem({ node, collection, depth, ...props }: TreeProps & { node: FolderNode; collection: Collection; depth: number }) {
  return <details className="folder-group" open><summary style={{ paddingLeft: `${14 + depth * 14}px` }}><span className="chevron">›</span><span>{node.name}</span><span className="tree-actions"><button aria-label={`Edit authentication for ${node.name}`} onClick={(event) => { event.preventDefault(); props.onEditAuth(collection.id, node); }}>⚿</button><button aria-label={`Add request to ${node.name}`} onClick={(event) => { event.preventDefault(); props.onCreateRequest(collection.id, node.id); }}>+</button><button aria-label={`Rename ${node.name}`} onClick={(event) => { event.preventDefault(); props.onRenameNode(collection.id, node); }}>✎</button><button className="danger-ghost" aria-label={`Delete ${node.name}`} onClick={(event) => { event.preventDefault(); props.onDeleteNode(collection.id, node); }}>×</button></span></summary><NodeList nodes={node.items} collection={collection} depth={depth + 1} {...props} /></details>;
}
