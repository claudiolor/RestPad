// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { HttpMethod, RequestDefinition } from '../../../shared/models';
import { RequestEditor } from './RequestEditor';

const request: RequestDefinition = {
  id: 'request',
  name: 'Create user',
  method: 'POST',
  url: 'https://example.test',
  query: [],
  headers: [],
  auth: { type: 'none' },
  body: { kind: 'raw', content: '{}', language: 'json' },
};

function props(method: HttpMethod): Parameters<typeof RequestEditor>[0] {
  return {
    request: { ...request, method },
    collectionId: 'collection',
    environment: null,
    environmentId: null,
    dirty: false,
    saving: false,
    versions: [],
    automaticLimit: 5,
    onChange: vi.fn(),
    onSave: vi.fn(),
    onDiscard: vi.fn(),
    onSaveNamed: vi.fn(),
    onRenameVersion: vi.fn(),
    onDeleteVersion: vi.fn(),
    onError: vi.fn(),
    onSaveEnvironment: vi.fn(),
    onManageEnvironments: vi.fn(),
  };
}

describe('RequestEditor discard action', () => {
  it('shows only for dirty requests and discards only after confirmation', () => {
    const editorProps = { ...props('GET'), onDiscard: vi.fn() };
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const { rerender } = render(<RequestEditor {...editorProps} />);
    expect(screen.queryByRole('button', { name: 'Discard' })).not.toBeInTheDocument();
    rerender(<RequestEditor {...editorProps} dirty />);
    const discard = screen.getByRole('button', { name: 'Discard' });
    expect(discard).toHaveClass('discard-link');
    expect(discard.parentElement).toHaveClass('dirty-actions');
    expect(screen.queryByText('Unsaved changes')).not.toBeInTheDocument();
    fireEvent.click(discard);
    expect(confirm).toHaveBeenCalledWith(
      'Discard unsaved changes to “Create user”? Every request field will return to its last saved state.',
    );
    expect(editorProps.onDiscard).toHaveBeenCalledTimes(1);
    confirm.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Discard' }));
    expect(editorProps.onDiscard).toHaveBeenCalledTimes(1);
  });

  it('uses Escape for the same confirmed discard action', () => {
    const editorProps = { ...props('GET'), dirty: true, onDiscard: vi.fn() };
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<RequestEditor {...editorProps} />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(editorProps.onDiscard).toHaveBeenCalledTimes(1);
  });

  it('does not discard on Escape while saving or another overlay is open', () => {
    const editorProps = { ...props('GET'), dirty: true, onDiscard: vi.fn() };
    const confirm = vi.spyOn(window, 'confirm');
    const { rerender } = render(<RequestEditor {...editorProps} />);
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirm).not.toHaveBeenCalled();
    dialog.remove();
    rerender(<RequestEditor {...editorProps} saving />);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(confirm).not.toHaveBeenCalled();
    expect(editorProps.onDiscard).not.toHaveBeenCalled();
  });

  it('disables discard while saving', () => {
    render(<RequestEditor {...props('GET')} dirty saving />);
    expect(screen.getByRole('button', { name: 'Discard' })).toBeDisabled();
  });
});

describe('RequestEditor default tabs', () => {
  it.each([
    ['POST', 'body'],
    ['PUT', 'body'],
    ['PATCH', 'body'],
    ['GET', 'params'],
  ] as const)('opens %s on the %s tab', (method, tab) => {
    render(<RequestEditor {...props(method)} />);
    expect(screen.getByRole('button', { name: tab === 'body' ? 'Body' : 'Params' })).toHaveClass(
      'active',
    );
  });

  it('opens Body when changing a request to POST and Params when changing back to GET', () => {
    const { rerender } = render(<RequestEditor {...props('GET')} />);
    expect(screen.getByRole('button', { name: 'Params' })).toHaveClass('active');
    rerender(<RequestEditor {...props('POST')} />);
    expect(screen.getByRole('button', { name: 'Body' })).toHaveClass('active');
    rerender(<RequestEditor {...props('GET')} />);
    expect(screen.getByRole('button', { name: 'Params' })).toHaveClass('active');
  });
});
