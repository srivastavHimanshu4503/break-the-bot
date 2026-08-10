/**
 * Template Formatter Utility (GE-004.1)
 *
 * Interpolates canonical placeholders (e.g., {seconds}, {points}, {penalty}) in template strings.
 */

export function formatTemplate(
  template: string,
  params: Record<string, string | number>
): string {
  if (!template) return '';
  return template.replace(/\{(\w+)\}/g, (match, key) => {
    return key in params ? String(params[key]) : match;
  });
}

export function deepFreeze<T extends object>(obj: T): Readonly<T> {
  if (obj === null || typeof obj !== 'object') {
    return obj;
  }
  Object.freeze(obj);
  for (const key of Object.keys(obj)) {
    const value = (obj as Record<string, unknown>)[key];
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      deepFreeze(value);
    }
  }
  return obj as Readonly<T>;
}
