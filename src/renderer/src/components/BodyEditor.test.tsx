// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BodyVersion } from '../../../shared/models';
import { BodyEditor } from './BodyEditor';
import { BodyVersionsPanel } from './BodyVersionsPanel';

describe('BodyEditor', () => {
  it('edits raw content and changes body types', async () => {
    const onChange = vi.fn();
    const { rerender } = render(
      <BodyEditor
        body={{ kind: 'raw', content: '{"one":1}', language: 'json' }}
        onChange={onChange}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Format JSON' }));
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'raw',
      content: '{\n  "one": 1\n}',
      language: 'json',
    });
    fireEvent.change(screen.getByLabelText('Body type'), { target: { value: 'urlencoded' } });
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'urlencoded', entries: [] });
    rerender(
      <BodyEditor
        body={{
          kind: 'urlencoded',
          entries: [{ id: 'field', key: 'a', value: 'b', enabled: true }],
        }}
        onChange={onChange}
      />,
    );
    fireEvent.change(screen.getByLabelText('Body parameters 1 value'), {
      target: { value: '{{token}}' },
    });
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'urlencoded',
      entries: [{ id: 'field', key: 'a', value: '{{token}}', enabled: true }],
    });
  });
});

describe('BodyVersionsPanel', () => {
  const versions: BodyVersion[] = [
    {
      id: 'named',
      requestId: 'request',
      body: { kind: 'raw', content: 'named body', language: 'json' },
      createdAt: '2026-01-01T00:00:00.000Z',
      name: 'Baseline',
    },
    {
      id: 'auto',
      requestId: 'request',
      body: { kind: 'raw', content: 'automatic body', language: 'json' },
      createdAt: '2026-01-02T00:00:00.000Z',
      name: null,
    },
  ];

  it('saves the current body by name and restores an immutable copy to the draft', async () => {
    const onSaveNamed = vi.fn().mockResolvedValue(undefined);
    const onRestore = vi.fn();
    const { unmount } = render(
      <BodyVersionsPanel
        body={{ kind: 'raw', content: 'current', language: 'json' }}
        versions={versions}
        automaticLimit={5}
        onSaveNamed={onSaveNamed}
        onRestore={onRestore}
        onRename={vi.fn()}
        onDelete={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('New version name'), {
      target: { value: 'Release body' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save current body as named version' }));
    await waitFor(() => expect(onSaveNamed).toHaveBeenCalledWith('Release body'));
    fireEvent.click(screen.getAllByRole('button', { name: 'Restore to draft' })[0]!);
    expect(onRestore).toHaveBeenCalledWith({
      kind: 'raw',
      content: 'named body',
      language: 'json',
    });
    expect(onRestore.mock.calls[0]![0]).not.toBe(versions[0]!.body);
    expect(screen.getByText(/newest 5 automatic versions are kept/)).toBeInTheDocument();
    unmount();
  });

  it('renames and deletes named versions through their stable IDs', async () => {
    const onRename = vi.fn().mockResolvedValue(undefined);
    const onDelete = vi.fn().mockResolvedValue(undefined);
    render(
      <BodyVersionsPanel
        body={{ kind: 'none' }}
        versions={[versions[0]!]}
        automaticLimit={0}
        onSaveNamed={vi.fn()}
        onRestore={vi.fn()}
        onRename={onRename}
        onDelete={onDelete}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Rename' }));
    fireEvent.change(screen.getByLabelText('Rename version'), { target: { value: 'New name' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(onRename).toHaveBeenCalledWith('named', 'New name'));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith('named'));
  });
});
