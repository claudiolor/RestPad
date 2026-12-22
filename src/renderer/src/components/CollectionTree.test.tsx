// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Collection, FolderNode } from '../../../shared/models';
import { CollectionTree } from './CollectionTree';

const nested: FolderNode = {
  id: 'nested',
  kind: 'folder',
  name: 'Nested',
  items: [],
  auth: { type: 'bearer', token: 'nested' },
};
const outer: FolderNode = { id: 'outer', kind: 'folder', name: 'Outer', items: [nested] };
const collection: Collection = {
  id: 'collection',
  name: 'API',
  items: [outer],
  auth: { type: 'bearer', token: 'collection' },
};

function treeProps() {
  return {
    collections: [collection],
    selectedRequestId: null,
    onSelect: vi.fn(),
    onCreateCollection: vi.fn(),
    onRenameCollection: vi.fn(),
    onDeleteCollection: vi.fn(),
    onCreateRequest: vi.fn(),
    onCreateFolder: vi.fn(),
    onRenameNode: vi.fn(),
    onDeleteNode: vi.fn(),
    onEditAuth: vi.fn(),
  } satisfies Parameters<typeof CollectionTree>[0];
}

describe('CollectionTree parent auth actions', () => {
  it('invokes collection and nested-folder actions with their identities and current auth', () => {
    const props = treeProps();
    render(<CollectionTree {...props} />);
    fireEvent.click(screen.getByRole('button', { name: 'Actions for API' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit authentication for API' }));
    expect(props.onEditAuth).toHaveBeenNthCalledWith(1, 'collection', collection);
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Outer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit authentication for Outer' }));
    expect(props.onEditAuth).toHaveBeenNthCalledWith(2, 'collection', outer);
    fireEvent.click(screen.getByRole('button', { name: 'Actions for Nested' }));
    fireEvent.click(screen.getByRole('button', { name: 'Edit authentication for Nested' }));
    expect(props.onEditAuth).toHaveBeenNthCalledWith(3, 'collection', nested);
  });

  it('keeps parent-auth actions keyboard-focusable', () => {
    render(<CollectionTree {...treeProps()} />);
    const collectionAction = screen.getByRole('button', { name: 'Actions for API' });
    const folderAction = screen.getByRole('button', { name: 'Actions for Nested' });
    collectionAction.focus();
    expect(collectionAction).toHaveFocus();
    folderAction.focus();
    expect(folderAction).toHaveFocus();
  });

  it('uses the shared pencil and trash icons on request rows', () => {
    const props = treeProps();
    props.collections = [
      {
        id: 'requests',
        name: 'Requests',
        items: [
          {
            id: 'request',
            kind: 'request',
            name: 'Get user',
            method: 'GET',
            url: '',
            query: [],
            headers: [],
            auth: { type: 'none' },
            body: { kind: 'none' },
          },
        ],
      },
    ];
    render(<CollectionTree {...props} />);
    expect(
      screen
        .getByRole('button', { name: 'Rename Get user' })
        .querySelector('svg[data-icon="rename"]'),
    ).toBeInTheDocument();
    expect(
      screen
        .getByRole('button', { name: 'Delete Get user' })
        .querySelector('svg[data-icon="delete"]'),
    ).toBeInTheDocument();
  });

  it('reveals one options menu and closes it with Escape, restoring trigger focus', () => {
    render(<CollectionTree {...treeProps()} />);
    const trigger = screen.getByRole('button', { name: 'Actions for API' });
    expect(screen.queryByRole('button', { name: 'Add request to API' })).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const addRequest = screen.getByRole('button', { name: 'Add request to API' });
    expect(addRequest).toBeInTheDocument();
    expect(addRequest.querySelector('svg[data-icon="request"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(
      screen
        .getByRole('button', { name: 'Edit authentication for API' })
        .querySelector('svg[data-icon="auth"]'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Delete API' }).querySelector('svg[data-icon="delete"]'),
    ).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('button', { name: 'Add request to API' })).not.toBeInTheDocument();
  });
});
