import { useEffect, useId, useRef, useState } from 'react';
import type { Collection, CollectionNode, FolderNode } from '../../../shared/models';
import { Icon, type IconName } from './Icon';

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
    <summary><Icon name="chevronRight" className="chevron" /><span className="collection-name" title={collection.name}>{collection.name}</span><TreeOptionsMenu name={collection.name} actions={[
      { text: 'Add request', icon: 'request', label: `Add request to ${collection.name}`, onSelect: () => props.onCreateRequest(collection.id, null) },
      { text: 'Add folder', icon: 'folder', label: `Add folder to ${collection.name}`, onSelect: () => props.onCreateFolder(collection.id, null) },
      { text: 'Edit authentication', icon: 'auth', label: `Edit authentication for ${collection.name}`, onSelect: () => props.onEditAuth(collection.id, collection) },
      { text: 'Rename', icon: 'rename', label: `Rename ${collection.name}`, onSelect: () => props.onRenameCollection(collection.id, collection.name) },
      { text: 'Delete…', icon: 'delete', label: `Delete ${collection.name}`, danger: true, onSelect: () => props.onDeleteCollection(collection.id) },
    ]} /></summary>
    <NodeList nodes={collection.items} collection={collection} depth={0} {...props} />
  </details>)}{props.collections.length === 0 && <div className="empty-sidebar"><p>No collections yet.</p><button className="secondary-button" onClick={props.onCreateCollection}>Create your first collection</button></div>}</div>;
}

function NodeList({ nodes, collection, depth, ...props }: TreeProps & { nodes: CollectionNode[]; collection: Collection; depth: number }) {
  return <div>{nodes.map((node) => node.kind === 'folder' ? <FolderItem key={node.id} node={node} collection={collection} depth={depth} {...props} /> : <div className={`request-tree-row${props.selectedRequestId === node.id ? ' selected' : ''}`} style={{ paddingLeft: `${18 + depth * 14}px` }} key={node.id}>
    <button className="request-select" onClick={() => props.onSelect(node.id)} title={node.name}><span className={`method-label method-${node.method.toLowerCase()}`}>{node.method.slice(0, 3)}</span><span>{node.name}</span></button>
    <span className="tree-actions"><button aria-label={`Rename ${node.name}`} onClick={() => props.onRenameNode(collection.id, node)}><Icon name="rename" /></button><button className="danger-ghost" aria-label={`Delete ${node.name}`} onClick={() => props.onDeleteNode(collection.id, node)}><Icon name="delete" /></button></span>
  </div>)}</div>;
}

function FolderItem({ node, collection, depth, ...props }: TreeProps & { node: FolderNode; collection: Collection; depth: number }) {
  return <details className="folder-group" open><summary style={{ paddingLeft: `${14 + depth * 14}px` }}><Icon name="chevronRight" className="chevron" /><span>{node.name}</span><TreeOptionsMenu name={node.name} actions={[
    { text: 'Add request', icon: 'request', label: `Add request to ${node.name}`, onSelect: () => props.onCreateRequest(collection.id, node.id) },
    { text: 'Edit authentication', icon: 'auth', label: `Edit authentication for ${node.name}`, onSelect: () => props.onEditAuth(collection.id, node) },
    { text: 'Rename', icon: 'rename', label: `Rename ${node.name}`, onSelect: () => props.onRenameNode(collection.id, node) },
    { text: 'Delete…', icon: 'delete', label: `Delete ${node.name}`, danger: true, onSelect: () => props.onDeleteNode(collection.id, node) },
  ]} /></summary><NodeList nodes={node.items} collection={collection} depth={depth + 1} {...props} /></details>;
}

interface TreeOption {
  text: string;
  icon: IconName;
  label: string;
  danger?: boolean;
  onSelect(): void;
}

function TreeOptionsMenu({ name, actions }: { name: string; actions: TreeOption[] }) {
  const [open, setOpen] = useState(false);
  const container = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [open]);
  return <span className={`tree-actions${open ? ' menu-open' : ''}`} ref={container}>
    <button ref={trigger} className="tree-options-trigger" title="Options" aria-label={`Actions for ${name}`} aria-expanded={open} aria-controls={menuId} onClick={(event) => {
      event.preventDefault(); event.stopPropagation(); setOpen((current) => !current);
    }}><Icon name="more" /></button>
    {open && <span className="tree-options-popover" id={menuId} onClick={(event) => { event.preventDefault(); event.stopPropagation(); }}>
      {actions.map((action) => <button key={action.label} className={action.danger ? 'danger-ghost' : undefined} aria-label={action.label} onClick={(event) => {
        event.preventDefault(); event.stopPropagation(); setOpen(false); action.onSelect();
      }}><Icon name={action.icon} className="tree-option-icon" /><span>{action.text}</span></button>)}
    </span>}
  </span>;
}
