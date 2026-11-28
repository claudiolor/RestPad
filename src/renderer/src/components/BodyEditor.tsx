import type { BodyConfig } from '../../../shared/models';
import { JsonBodyEditor } from './JsonBodyEditor';
import { KeyValueEditor } from './KeyValueEditor';

type FormBody = Extract<BodyConfig, { kind: 'urlencoded' | 'formData' }>;

interface BodyEditorProps {
  body: BodyConfig;
  onChange(body: BodyConfig): void;
}

export function BodyEditor({ body, onChange }: BodyEditorProps) {
  const changeKind = (kind: BodyConfig['kind']) => {
    switch (kind) {
      case 'none':
        onChange({ kind: 'none' });
        break;
      case 'raw':
        onChange({
          kind: 'raw',
          content: body.kind === 'raw' ? body.content : '',
          language: body.kind === 'raw' ? body.language : 'json',
        });
        break;
      case 'urlencoded':
      case 'formData':
        onChange({
          kind,
          entries: body.kind === 'urlencoded' || body.kind === 'formData'
            ? body.entries
            : [],
        });
        break;
    }
  };
  const changeEntries = (entries: FormBody['entries']) => {
    if (body.kind === 'urlencoded' || body.kind === 'formData') {
      onChange({ ...body, entries });
    }
  };

  return (
    <div className="body-editor">
      <div className="body-toolbar">
        <label>
          Body type
          <select
            aria-label="Body type"
            value={body.kind}
            onChange={(event) => changeKind(event.target.value as BodyConfig['kind'])}
          >
            <option value="none">None</option>
            <option value="raw">Raw</option>
            <option value="urlencoded">URL encoded</option>
            <option value="formData">Form data</option>
          </select>
        </label>
        {body.kind === 'raw' && (
          <label>
            Format
            <select
              aria-label="Body format"
              value={body.language}
              onChange={(event) => onChange({
                ...body,
                language: event.target.value as 'text' | 'json',
              })}
            >
              <option value="json">JSON</option>
              <option value="text">Text</option>
            </select>
          </label>
        )}
      </div>

      {body.kind === 'none' && (
        <div className="empty-state compact">This request has no body.</div>
      )}
      {body.kind === 'raw' && body.language === 'json' && (
        <JsonBodyEditor
          value={body.content}
          onChange={(content) => onChange({ ...body, content })}
        />
      )}
      {body.kind === 'raw' && body.language === 'text' && (
        <textarea
          className="body-textarea"
          aria-label="Raw request body"
          spellCheck={false}
          value={body.content}
          placeholder="Plain text body"
          onChange={(event) => onChange({ ...body, content: event.target.value })}
        />
      )}
      {(body.kind === 'urlencoded' || body.kind === 'formData') && (
        <KeyValueEditor
          label={body.kind === 'formData' ? 'Form fields' : 'Body parameters'}
          entries={body.entries}
          onChange={changeEntries}
        />
      )}
    </div>
  );
}
