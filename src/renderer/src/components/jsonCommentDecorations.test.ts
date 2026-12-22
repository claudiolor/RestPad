import { describe, expect, it } from 'vitest';
import { commentDecorationRanges } from './jsonCommentDecorations';

describe('JSON comment decorations', () => {
  it('does not treat comment markers inside a JSON string as comments', () => {
    expect(commentDecorationRanges('{"hello": "// world"}')).toEqual([]);
    expect(commentDecorationRanges('{"hello": "/* world */"}')).toEqual([]);
  });

  it('finds actual line and block comments outside strings', () => {
    const source = '// local comment\n{"hello": "// world", /* retained */\n"block": true}';
    const ranges = commentDecorationRanges(source);
    expect(ranges.map(({ from, to }) => source.slice(from, to))).toEqual([
      '// local comment',
      '/* retained */',
    ]);
  });
});
