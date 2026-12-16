import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { focusableIn, useFocusTrap } from './useFocusTrap';

function Dialog({ onClose, autofocusSecond = false }: { onClose: () => void; autofocusSecond?: boolean }) {
  const ref = useFocusTrap(true);
  return (
    <div ref={ref} role="dialog" aria-label="Test dialog">
      <button type="button" onClick={onClose}>Close</button>
      <input aria-label="Name" />
      <button type="button" data-autofocus={autofocusSecond ? '' : undefined}>Save</button>
    </div>
  );
}

function Page({ autofocusSecond = false }: { autofocusSecond?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Open</button>
      <button type="button">Behind</button>
      {open && <Dialog onClose={() => setOpen(false)} autofocusSecond={autofocusSecond} />}
    </>
  );
}

describe('useFocusTrap', () => {
  it('moves focus to the first form field when the dialog opens', async () => {
    render(<Page />);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    expect(screen.getByLabelText('Name')).toHaveFocus();
  });

  it('prefers an element marked data-autofocus', async () => {
    render(<Page autofocusSecond />);

    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('Tab wraps from the last control to the first, never reaching the page behind', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    await userEvent.tab(); // Name -> Save
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await userEvent.tab(); // Save -> wraps to Close
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Behind' })).not.toHaveFocus();
  });

  it('Shift+Tab wraps from the first control to the last', async () => {
    render(<Page />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));

    await userEvent.tab({ shift: true }); // Name -> Close
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await userEvent.tab({ shift: true }); // Close -> wraps to Save
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
  });

  it('returns focus to the opener when the dialog closes', async () => {
    render(<Page />);
    const opener = screen.getByRole('button', { name: 'Open' });

    await userEvent.click(opener);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it('focuses the container itself when it has nothing focusable', () => {
    function Empty() {
      const ref = useFocusTrap(true);
      return <div ref={ref} role="dialog" aria-label="Empty">Nothing here</div>;
    }
    render(<Empty />);

    expect(screen.getByRole('dialog')).toHaveFocus();
  });
});

describe('focusableIn', () => {
  it('skips disabled controls and content of collapsed sections, but keeps their summaries', () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <button>One</button>
      <button disabled>Disabled</button>
      <input type="hidden" />
      <details><summary>Closed</summary><input aria-label="hidden field" />
        <details open><summary>Inner</summary><button>Inner button</button></details>
      </details>
      <details open><summary>Open</summary><input aria-label="visible field" /></details>
      <a href="#x">Link</a>
      <div tabindex="0">Custom</div>
      <div tabindex="-1">Not in order</div>
    `;

    const labels = focusableIn(container).map((el) => el.textContent?.trim() || el.getAttribute('aria-label'));

    expect(labels).toEqual(['One', 'Closed', 'Open', 'visible field', 'Link', 'Custom']);
  });
});
