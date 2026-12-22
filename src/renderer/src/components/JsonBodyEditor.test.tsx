// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { formatJsonDocument, JsonBodyEditor } from './JsonBodyEditor';

describe('formatJsonDocument', () => {
  it('formats JSON with two-space indentation', () => {
    expect(formatJsonDocument('{"one":1,"values":[true,null]}')).toBe(
      '{\n  "one": 1,\n  "values": [\n    true,\n    null\n  ]\n}',
    );
  });

  it('preserves line and block comments and allows trailing commas', () => {
    const source =
      '{\n// API token returned by the provider\n"token":"{{token}}",/* retained */\n"enabled":true,\n}';
    const formatted = formatJsonDocument(source);
    expect(formatted).toContain('// API token returned by the provider');
    expect(formatted).toContain('/* retained */');
    expect(formatted).toContain('"token": "{{token}}"');
    expect(formatted).toContain('"enabled": true');
  });

  it('rejects invalid content rather than partially formatting it', () => {
    expect(() => formatJsonDocument('{"broken": }')).toThrow('Cannot format invalid JSON/JSONC');
    expect(formatJsonDocument('  \n')).toBe('  \n');
  });
});

describe('JsonBodyEditor commands', () => {
  it('comments and uncomments the current line with keyboard shortcuts', async () => {
    const onChange = vi.fn();
    render(<JsonBodyEditor value={'{"one":1}'} onChange={onChange} />);
    const editor = await screen.findByLabelText('Raw request body');
    fireEvent.keyDown(editor, { key: '/', ctrlKey: true });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('// {"one":1}'));
    fireEvent.keyDown(editor, { key: '/', ctrlKey: true });
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('{"one":1}'));
  });

  it('formats with the toolbar and avoids duplicate callbacks for a no-op', async () => {
    const onChange = vi.fn();
    render(<JsonBodyEditor value={'{"one":1}'} onChange={onChange} />);
    await screen.findByLabelText('Raw request body');
    fireEvent.click(screen.getByRole('button', { name: 'Format JSON' }));
    await waitFor(() => expect(onChange).toHaveBeenLastCalledWith('{\n  "one": 1\n}'));
    fireEvent.click(screen.getByRole('button', { name: 'Format JSON' }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('shows an inline error and does not emit a change for invalid JSON', async () => {
    const onChange = vi.fn();
    render(<JsonBodyEditor value={'{"broken": }'} onChange={onChange} />);
    await screen.findByLabelText('Raw request body');
    fireEvent.click(screen.getByRole('button', { name: 'Format JSON' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Cannot format invalid JSON/JSONC');
    expect(onChange).not.toHaveBeenCalled();
  });
});
