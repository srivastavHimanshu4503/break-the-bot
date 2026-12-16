import { describe, expect, it } from 'vitest';

import { deepFreeze, formatTemplate } from './formatter';

describe('formatTemplate', () => {
  it('replaces placeholders with string and number values', () => {
    expect(formatTemplate('{points} pts for {name}', { points: 100, name: 'Neo' })).toBe(
      '100 pts for Neo',
    );
  });

  it('replaces every occurrence of the same placeholder', () => {
    expect(formatTemplate('{n} and {n}', { n: 2 })).toBe('2 and 2');
  });

  it('leaves unknown placeholders untouched', () => {
    expect(formatTemplate('Next in {seconds}s', {})).toBe('Next in {seconds}s');
  });

  it('formats zero rather than treating it as missing', () => {
    expect(formatTemplate('-{penalty} pts', { penalty: 0 })).toBe('-0 pts');
  });

  it('returns templates without placeholders unchanged', () => {
    expect(formatTemplate('No tokens here', { x: 1 })).toBe('No tokens here');
  });

  it('returns an empty string for an empty template', () => {
    expect(formatTemplate('', { x: 1 })).toBe('');
  });
});

describe('deepFreeze', () => {
  it('freezes nested objects and arrays and returns the same object', () => {
    const value = { a: { b: { c: 1 } }, list: [{ d: 2 }] };

    const frozen = deepFreeze(value);

    expect(frozen).toBe(value);
    expect(Object.isFrozen(frozen)).toBe(true);
    expect(Object.isFrozen(frozen.a.b)).toBe(true);
    expect(Object.isFrozen(frozen.list)).toBe(true);
    expect(Object.isFrozen(frozen.list[0])).toBe(true);
  });

  it('makes mutation fail in strict mode', () => {
    const frozen = deepFreeze({ nested: { value: 1 } });

    expect(() => {
      (frozen.nested as { value: number }).value = 2;
    }).toThrow(TypeError);
  });
});
