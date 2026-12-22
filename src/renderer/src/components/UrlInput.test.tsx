// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Environment } from '../../../shared/models';
import { UrlInput } from './UrlInput';

function environment(): Environment {
  return {
    id: 'env',
    name: 'Local',
    variables: [
      { id: 'host', key: 'host', kind: 'text', value: 'localhost:3000', enabled: true },
      {
        id: 'token',
        key: 'apiToken',
        kind: 'secret',
        providerId: 'onepassword',
        reference: 'op://Local/API/token',
        enabled: true,
      },
    ],
  };
}

function inputProps(
  overrides: Partial<Parameters<typeof UrlInput>[0]> = {},
): Parameters<typeof UrlInput>[0] {
  return {
    value: 'http://{{host}}/users?token={{apiToken}}',
    environment: environment(),
    onChange: vi.fn(),
    onSaveEnvironment: vi.fn().mockResolvedValue(undefined),
    onManageEnvironments: vi.fn(),
    ...overrides,
  };
}

describe('UrlInput variables', () => {
  it('edits URL text natively and persists a text-variable change from the popover', async () => {
    const props = inputProps();
    render(<UrlInput {...props} />);
    fireEvent.change(screen.getByLabelText('Request URL'), {
      target: { value: 'https://new.test' },
    });
    expect(props.onChange).toHaveBeenCalledWith('https://new.test');
    const hostToken = screen.getByRole('button', { name: 'Edit host in URL' });
    fireEvent.mouseEnter(hostToken);
    expect(screen.getByRole('tooltip')).toHaveTextContent('localhost:3000');
    fireEvent.click(screen.getByRole('button', { name: 'Edit host in URL' }));
    fireEvent.change(screen.getByLabelText('Value for {{host}}'), {
      target: { value: 'localhost:8080' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save variable' }));
    await waitFor(() =>
      expect(props.onSaveEnvironment).toHaveBeenCalledWith({
        ...environment(),
        variables: [
          { id: 'host', key: 'host', kind: 'text', value: 'localhost:8080', enabled: true },
          environment().variables[1],
        ],
      }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('keeps the URL input focused on token mouse-down so a scrolled click can complete', () => {
    render(<UrlInput {...inputProps()} />);
    const urlInput = screen.getByLabelText('Request URL');
    urlInput.focus();
    const hostToken = screen.getByRole('button', { name: 'Edit host in URL' });

    expect(fireEvent.mouseDown(hostToken)).toBe(false);
    expect(urlInput).toHaveFocus();
    fireEvent.mouseUp(hostToken);
    fireEvent.click(hostToken);

    expect(screen.getByRole('dialog', { name: 'Edit variable host' })).toBeVisible();
  });

  it('previews only secret references and updates references without a plaintext secret value', async () => {
    const props = inputProps();
    render(<UrlInput {...props} />);
    const secretToken = screen.getByRole('button', { name: 'Edit apiToken in URL' });
    fireEvent.mouseEnter(secretToken);
    expect(screen.getByRole('tooltip')).toHaveTextContent('op://Local/API/token');
    expect(screen.getByRole('tooltip')).toHaveTextContent('resolved only when sending');
    fireEvent.click(screen.getByRole('button', { name: 'Edit apiToken in URL' }));
    fireEvent.change(screen.getByLabelText('Value for {{apiToken}}'), {
      target: { value: 'op://Other/API/token' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save variable' }));
    await waitFor(() =>
      expect(props.onSaveEnvironment).toHaveBeenCalledWith({
        ...environment(),
        variables: [
          environment().variables[0],
          {
            id: 'token',
            key: 'apiToken',
            kind: 'secret',
            providerId: 'onepassword',
            reference: 'op://Other/API/token',
            enabled: true,
          },
        ],
      }),
    );
  });

  it('creates a missing variable and offers environment management when none is selected', async () => {
    const props = inputProps({ value: 'https://{{missing}}' });
    render(<UrlInput {...props} />);
    fireEvent.mouseEnter(screen.getByRole('button', { name: 'Edit missing in URL' }));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Not defined');
    fireEvent.click(screen.getByRole('button', { name: 'Edit missing in URL' }));
    fireEvent.change(screen.getByLabelText('Value for {{missing}}'), {
      target: { value: 'created.test' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save variable' }));
    await waitFor(() =>
      expect(props.onSaveEnvironment).toHaveBeenCalledWith({
        ...environment(),
        variables: [
          ...environment().variables,
          expect.objectContaining({
            key: 'missing',
            kind: 'text',
            value: 'created.test',
            enabled: true,
          }),
        ],
      }),
    );
    props.environment = null;
    render(<UrlInput {...props} />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Edit missing in URL' })[1]!);
    fireEvent.click(screen.getByRole('button', { name: 'Manage environments' }));
    expect(props.onManageEnvironments).toHaveBeenCalledTimes(1);
  });
});
