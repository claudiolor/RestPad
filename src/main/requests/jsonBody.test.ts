import { describe, expect, it } from 'vitest';
import { InvalidJsonBodyError, strictJsonForRequest, withoutJsonComments } from './jsonBody';

describe('JSON request bodies', () => {
  it('removes local comments without touching comment markers inside strings', () => {
    const input =
      '{\n  "url": "https://example.test/api//v1", /* deployment note */\n  "text": "// not a comment",\n  "enabled": true // {{disabledVariable}}\n}';
    const result = strictJsonForRequest(input);
    expect(JSON.parse(result)).toEqual({
      url: 'https://example.test/api//v1',
      text: '// not a comment',
      enabled: true,
    });
    expect(result).not.toContain('deployment note');
    expect(result).not.toContain('disabledVariable');
  });

  it('allows an empty body after comment removal', () => {
    expect(strictJsonForRequest('// local-only comment\n').trim()).toBe('');
    expect(strictJsonForRequest('  \n')).toBe('  \n');
  });

  it('accepts block comments and keeps JSON structure intact', () => {
    const source = withoutJsonComments('{"a":1,/* middle */"b":2}');
    expect(JSON.parse(source)).toEqual({ a: 1, b: 2 });
  });

  it('rejects malformed JSON and trailing commas before network I/O', () => {
    expect(() => strictJsonForRequest('{"broken": }')).toThrow(InvalidJsonBodyError);
    expect(() => strictJsonForRequest('{"valid": true,}')).toThrow('remove trailing commas');
    expect(() => strictJsonForRequest('// comment\n{"alsoInvalid": true,}')).toThrow(
      InvalidJsonBodyError,
    );
  });
});
