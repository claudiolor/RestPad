import { useEffect, useRef, useState } from 'react';
import { basicSetup, EditorView } from 'codemirror';
import { toggleLineComment } from '@codemirror/commands';
import { json, jsonLanguage } from '@codemirror/lang-json';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { EditorState, Prec } from '@codemirror/state';
import { keymap, placeholder } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { applyEdits, format, parse, printParseErrorCode, type ParseError } from 'jsonc-parser';
import { jsonCommentDecorations } from './jsonCommentDecorations';

export function formatJsonDocument(document: string): string {
  if (!document.trim()) return document;
  const errors: ParseError[] = [];
  parse(document, errors, { allowTrailingComma: true });
  if (errors.length)
    throw new Error(`Cannot format invalid JSON/JSONC (${printParseErrorCode(errors[0]!.error)}).`);
  return applyEdits(
    document,
    format(document, undefined, { insertSpaces: true, tabSize: 2, eol: '\n' }),
  );
}

const highlightStyle = HighlightStyle.define([
  { tag: tags.propertyName, color: '#b6f36b' },
  { tag: tags.string, color: '#e5bc83' },
  { tag: tags.number, color: '#d6a5f3' },
  { tag: [tags.bool, tags.null], color: '#78baf0' },
  { tag: tags.comment, color: '#717b89', fontStyle: 'italic' },
  { tag: tags.punctuation, color: '#97a0ae' },
]);

export function JsonBodyEditor({
  value,
  onChange,
}: {
  value: string;
  onChange(value: string): void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const [message, setMessage] = useState('');
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      doc: value,
      parent: host.current,
      extensions: [
        basicSetup,
        EditorState.tabSize.of(2),
        json(),
        jsonLanguage.data.of({ commentTokens: { line: '//' } }),
        Prec.high(
          keymap.of([
            { key: 'Mod-/', run: toggleLineComment },
            {
              key: 'Shift-Mod-f',
              run: (current) => {
                try {
                  formatDocument(current);
                } catch (error) {
                  setMessage((error as Error).message);
                }
                return true;
              },
            },
          ]),
        ),
        syntaxHighlighting(highlightStyle),
        jsonCommentDecorations,
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Raw request body' }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            setMessage('');
            onChangeRef.current(update.state.doc.toString());
          }
        }),
        placeholder('{\n  "example": "{{variable}}"\n}'),
      ],
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // The editor owns its document. External updates are synchronized below.
  }, []);

  useEffect(() => {
    const editor = view.current;
    if (!editor) return;
    const current = editor.state.doc.toString();
    if (current === value) return;
    const head = Math.min(editor.state.selection.main.head, value.length);
    editor.dispatch({
      changes: { from: 0, to: current.length, insert: value },
      selection: { anchor: head },
    });
  }, [value]);

  const run = (action: 'comment' | 'format') => {
    const editor = view.current;
    if (!editor) return;
    if (action === 'comment') toggleLineComment(editor);
    else {
      try {
        formatDocument(editor);
      } catch (error) {
        setMessage((error as Error).message);
      }
    }
  };

  return (
    <div className="json-editor-group">
      <div className="json-editor-actions" aria-label="JSON editor actions">
        <button
          type="button"
          aria-label="Toggle comment"
          title="Comment or uncomment selected lines"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run('comment')}
        >
          Toggle comment <kbd>⌘/</kbd>
        </button>
        <button
          type="button"
          aria-label="Format JSON"
          title="Format JSON/JSONC while preserving comments"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => run('format')}
        >
          Format <kbd>⌘⇧F</kbd>
        </button>
      </div>
      <div className="code-editor-shell" ref={host} />
      {message && (
        <p className="editor-format-error" role="alert">
          {message}
        </p>
      )}
    </div>
  );
}

function formatDocument(editor: EditorView): void {
  const source = editor.state.doc.toString();
  const formatted = formatJsonDocument(source);
  if (formatted === source) return;
  editor.dispatch({
    changes: { from: 0, to: source.length, insert: formatted },
    selection: { anchor: 0 },
    userEvent: 'input.format',
  });
}
