import type { BodyConfig } from '../../../shared/models';
import { KeyValueEditor } from './KeyValueEditor';
import { JsonBodyEditor } from './JsonBodyEditor';

export function BodyEditor({ body, onChange }: { body: BodyConfig; onChange(body: BodyConfig): void }) {
  return <div className="body-editor">
    <div className="body-toolbar"><label>Body type<select aria-label="Body type" value={body.kind} onChange={(event) => {
      const kind = event.target.value;
      if (kind === 'none') onChange({ kind: 'none' });
      else if (kind === 'raw') onChange({ kind: 'raw', content: body.kind === 'raw' ? body.content : '', language: body.kind === 'raw' ? body.language : 'json' });
      else onChange({ kind: kind as 'urlencoded' | 'formData', entries: body.kind === 'urlencoded' || body.kind === 'formData' ? body.entries : [] });
    }}><option value="none">None</option><option value="raw">Raw</option><option value="urlencoded">URL encoded</option><option value="formData">Form data</option></select></label>
      {body.kind === 'raw' && <label>Format<select aria-label="Body format" value={body.language} onChange={(event) => onChange({ ...body, language: event.target.value as 'text' | 'json' })}><option value="json">JSON</option><option value="text">Text</option></select></label>}
    </div>
    {body.kind === 'none' && <div className="empty-state compact">This request has no body.</div>}
    {body.kind === 'raw' && body.language === 'json' && <JsonBodyEditor value={body.content} onChange={(content) => onChange({ ...body, content })} />}
    {body.kind === 'raw' && body.language === 'text' && <textarea className="body-textarea" aria-label="Raw request body" spellCheck={false} value={body.content} placeholder="Plain text body" onChange={(event) => onChange({ ...body, content: event.target.value })} />}
    {(body.kind === 'urlencoded' || body.kind === 'formData') && <KeyValueEditor label={body.kind === 'formData' ? 'Form fields' : 'Body parameters'} entries={body.entries} onChange={(entries) => onChange({ ...body, entries })} />}
  </div>;
}
