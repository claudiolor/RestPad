import { StateField } from '@codemirror/state';
import { Decoration, EditorView, type DecorationSet } from '@codemirror/view';
import { createScanner } from 'jsonc-parser';

// jsonc-parser SyntaxKind values for the lockfile-pinned release.
const EOF = 17;
const COMMENT_TOKENS = new Set([12, 13]);

export interface CommentRange {
  from: number;
  to: number;
}

export function commentDecorationRanges(document: string): CommentRange[] {
  const scanner = createScanner(document, false);
  const ranges: CommentRange[] = [];
  let token = scanner.scan();
  while (token !== EOF) {
    if (COMMENT_TOKENS.has(token)) {
      const from = scanner.getTokenOffset();
      ranges.push({ from, to: from + scanner.getTokenLength() });
    }
    token = scanner.scan();
  }
  return ranges;
}

function commentDecorations(document: string): DecorationSet {
  return Decoration.set(
    commentDecorationRanges(document).map(({ from, to }) =>
      Decoration.mark({ class: 'cm-json-comment' }).range(from, to),
    ),
  );
}

export const jsonCommentDecorations = StateField.define<DecorationSet>({
  create: (state) => commentDecorations(state.doc.toString()),
  update: (decorations, transaction) =>
    transaction.docChanged ? commentDecorations(transaction.newDoc.toString()) : decorations,
  provide: (field) => EditorView.decorations.from(field),
});
