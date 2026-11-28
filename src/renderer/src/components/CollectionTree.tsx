import type {
  Collection,
  CollectionNode,
  FolderNode,
  RequestNode,
} from '../../../shared/models';
import { Icon } from './Icon';
import { OptionsMenu, type OptionsMenuItem } from './OptionsMenu';

export interface CollectionTreeProps {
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

type NodeListProps = CollectionTreeProps & {
  nodes: CollectionNode[];
  collection: Collection;
  depth: number;
};

type NodeItemProps = CollectionTreeProps & {
  collection: Collection;
  depth: number;
};

export function CollectionTree(props: CollectionTreeProps) {
  return (
    <div className="collection-tree">
      {props.collections.map((collection) => {
        const actions: OptionsMenuItem[] = [
          {
            text: 'Add request',
            icon: 'request',
            label: `Add request to ${collection.name}`,
            onSelect: () => props.onCreateRequest(collection.id, null),
          },
          {
            text: 'Add folder',
            icon: 'folder',
            label: `Add folder to ${collection.name}`,
            onSelect: () => props.onCreateFolder(collection.id, null),
          },
          {
            text: 'Edit authentication',
            icon: 'auth',
            label: `Edit authentication for ${collection.name}`,
            onSelect: () => props.onEditAuth(collection.id, collection),
          },
          {
            text: 'Rename',
            icon: 'rename',
            label: `Rename ${collection.name}`,
            onSelect: () => props.onRenameCollection(collection.id, collection.name),
          },
          {
            text: 'Delete…',
            icon: 'delete',
            label: `Delete ${collection.name}`,
            danger: true,
            onSelect: () => props.onDeleteCollection(collection.id),
          },
        ];

        return (
          <details className="collection-group" open key={collection.id}>
            <summary>
              <Icon name="chevronRight" className="chevron" />
              <span className="collection-name" title={collection.name}>
                {collection.name}
              </span>
              <OptionsMenu name={collection.name} actions={actions} />
            </summary>
            <NodeList
              nodes={collection.items}
              collection={collection}
              depth={0}
              {...props}
            />
          </details>
        );
      })}
      {props.collections.length === 0 && (
        <div className="empty-sidebar">
          <p>No collections yet.</p>
          <button className="secondary-button" onClick={props.onCreateCollection}>
            Create your first collection
          </button>
        </div>
      )}
    </div>
  );
}

function NodeList({ nodes, collection, depth, ...props }: NodeListProps) {
  return (
    <div>
      {nodes.map((node) => node.kind === 'folder' ? (
        <FolderItem
          key={node.id}
          node={node}
          collection={collection}
          depth={depth}
          {...props}
        />
      ) : (
        <RequestItem
          key={node.id}
          node={node}
          collection={collection}
          depth={depth}
          {...props}
        />
      ))}
    </div>
  );
}

function RequestItem({
  node,
  collection,
  depth,
  ...props
}: NodeItemProps & { node: RequestNode }) {
  return (
    <div
      className={`request-tree-row${props.selectedRequestId === node.id ? ' selected' : ''}`}
      style={{ paddingLeft: `${18 + depth * 14}px` }}
    >
      <button
        className="request-select"
        onClick={() => props.onSelect(node.id)}
        title={node.name}
      >
        <span className={`method-label method-${node.method.toLowerCase()}`}>
          {node.method.slice(0, 3)}
        </span>
        <span>{node.name}</span>
      </button>
      <span className="tree-actions">
        <button
          aria-label={`Rename ${node.name}`}
          onClick={() => props.onRenameNode(collection.id, node)}
        >
          <Icon name="rename" />
        </button>
        <button
          className="danger-ghost"
          aria-label={`Delete ${node.name}`}
          onClick={() => props.onDeleteNode(collection.id, node)}
        >
          <Icon name="delete" />
        </button>
      </span>
    </div>
  );
}

function FolderItem({
  node,
  collection,
  depth,
  ...props
}: NodeItemProps & { node: FolderNode }) {
  const actions: OptionsMenuItem[] = [
    {
      text: 'Add request',
      icon: 'request',
      label: `Add request to ${node.name}`,
      onSelect: () => props.onCreateRequest(collection.id, node.id),
    },
    {
      text: 'Edit authentication',
      icon: 'auth',
      label: `Edit authentication for ${node.name}`,
      onSelect: () => props.onEditAuth(collection.id, node),
    },
    {
      text: 'Rename',
      icon: 'rename',
      label: `Rename ${node.name}`,
      onSelect: () => props.onRenameNode(collection.id, node),
    },
    {
      text: 'Delete…',
      icon: 'delete',
      label: `Delete ${node.name}`,
      danger: true,
      onSelect: () => props.onDeleteNode(collection.id, node),
    },
  ];

  return (
    <details className="folder-group" open>
      <summary style={{ paddingLeft: `${14 + depth * 14}px` }}>
        <Icon name="chevronRight" className="chevron" />
        <span>{node.name}</span>
        <OptionsMenu name={node.name} actions={actions} />
      </summary>
      <NodeList
        nodes={node.items}
        collection={collection}
        depth={depth + 1}
        {...props}
      />
    </details>
  );
}
