import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { BrandMark, PLATFORM_NAME } from './BrandMark';

describe('BrandMark', () => {
  it('shows the platform name', () => {
    render(<BrandMark />);

    expect(screen.getByLabelText(PLATFORM_NAME)).toHaveTextContent('Break the Bot');
  });
});

// Regression: the platform no longer carries branding from earlier hosted events.
describe('no earlier event branding', () => {
  const root = path.resolve(__dirname, '../..');
  const scanned = ['src', 'public', 'index.html'];
  const textFile = /\.(tsx?|jsx?|css|json|svg|html|md)$/;

  function files(entry: string): string[] {
    const full = path.join(root, entry);
    if (textFile.test(entry)) return [full];
    try {
      return readdirSync(full, { recursive: true, encoding: 'utf8' })
        .filter((name) => textFile.test(name))
        .map((name) => path.join(full, name));
    } catch {
      return [];
    }
  }

  it('scans the frontend source', () => {
    expect(scanned.flatMap(files).length).toBeGreaterThan(50);
  });

  it.each(['inmobi', 'glance', 'encore'])('no source file mentions "%s"', (word) => {
    const offenders = scanned
      .flatMap(files)
      .filter((file) => !file.endsWith('BrandMark.test.tsx'))
      .filter((file) => readFileSync(file, 'utf8').toLowerCase().includes(word));

    expect(offenders).toEqual([]);
  });
});
