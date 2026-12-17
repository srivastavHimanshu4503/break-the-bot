import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { api, assetUrl, type ExperienceDocument } from '@/lib/api';
import { basePackFor } from '@/experience';

const base = basePackFor('spider');

import { ExperienceEditor } from './ExperienceEditor';

const A = 'a'.repeat(64);
const B = 'b'.repeat(64);

/** Renders the editor with real state and exposes the latest document. */
function renderEditor(initial: ExperienceDocument = { basePack: 'spider' }) {
  const latest = { value: initial };
  function Harness() {
    const [value, setValue] = useState(initial);
    latest.value = value;
    return <ExperienceEditor value={value} onChange={setValue} />;
  }
  render(<Harness />);
  return latest;
}

const png = (name = 'slide.png') => new File([new Uint8Array([137, 80, 78, 71])], name, { type: 'image/png' });

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ExperienceEditor', () => {
  it("shows the base pack's text as placeholders and records overrides", async () => {
    const latest = renderEditor();

    const title = screen.getByLabelText('Title');
    expect(title).toHaveAttribute('placeholder', base.story.title);
    await userEvent.type(title, 'Jungle Run');

    expect(latest.value.story?.title).toBe('Jungle Run');
  });

  it('warns that the pack is public', () => {
    renderEditor();

    expect(screen.getByText(/public once the event is live/)).toBeInTheDocument();
  });

  it('uploads a slide, then lets the admin title, reorder and remove slides', async () => {
    vi.spyOn(api, 'uploadAsset').mockResolvedValue({ id: B, content_type: 'image/png', size: 4 });
    const latest = renderEditor({ prologueSlides: [{ title: 'First', image: A }] });

    await userEvent.upload(screen.getByLabelText('Add slide'), png());
    await waitFor(() => expect(latest.value.prologueSlides).toHaveLength(2));
    expect(screen.getByAltText('Slide 2 preview')).toHaveAttribute('src', assetUrl(B));

    await userEvent.type(screen.getByLabelText('Slide 2 title'), 'Second');
    await userEvent.click(screen.getByRole('button', { name: 'Move slide 2 up' }));
    expect(latest.value.prologueSlides).toEqual([{ title: 'Second', image: B }, { title: 'First', image: A }]);

    await userEvent.click(screen.getByRole('button', { name: 'Remove slide 1' }));
    expect(latest.value.prologueSlides).toEqual([{ title: 'First', image: A }]);
  });

  it('refuses files that are not PNG, JPEG or WebP without uploading', async () => {
    const upload = vi.spyOn(api, 'uploadAsset');
    renderEditor();

    const svg = new File(['<svg/>'], 'logo.svg', { type: 'image/svg+xml' });
    await userEvent.upload(screen.getByLabelText('Add slide'), svg, { applyAccept: false });

    expect(await screen.findByRole('alert')).toHaveTextContent('Choose a PNG, JPEG or WebP image.');
    expect(upload).not.toHaveBeenCalled();
  });

  it('shows the upload error from the server', async () => {
    vi.spyOn(api, 'uploadAsset').mockRejectedValue(new Error('Images must be at most 2 MB.'));
    renderEditor();

    await userEvent.upload(screen.getByLabelText('Add slide'), png());

    expect(await screen.findByRole('alert')).toHaveTextContent('Images must be at most 2 MB.');
  });

  it('sets the logo, accent colour and wording', async () => {
    vi.spyOn(api, 'uploadAsset').mockResolvedValue({ id: A, content_type: 'image/png', size: 4 });
    const latest = renderEditor();

    await userEvent.click(screen.getByText('Branding'));
    await userEvent.upload(screen.getByLabelText('Upload logo'), png('logo.png'));
    await waitFor(() => expect(latest.value.branding?.logo).toBe(A));
    await userEvent.selectOptions(screen.getByLabelText('Accent colour'), 'matrix-green');
    await userEvent.click(screen.getByText('Wording'));
    await userEvent.type(screen.getByLabelText('Tier'), 'Trail');

    expect(latest.value.themeId).toBe('matrix-green');
    expect(latest.value.terminology?.tier).toBe('Trail');
  });

  it('edits any screen text under Advanced', async () => {
    const latest = renderEditor();

    await userEvent.click(screen.getByText('Advanced: all screen text'));
    await userEvent.click(screen.getByText('login'));
    await userEvent.type(screen.getByLabelText('login.welcomeTitle'), 'Welcome, explorer');

    expect(latest.value.ui?.['login.welcomeTitle']).toBe('Welcome, explorer');
  });
});

describe('ExperienceEditor debriefs', () => {
  it('adds, writes and removes per-tier debriefs, showing the pack line as the hint', async () => {
    const latest = renderEditor();

    await userEvent.click(screen.getByText('Debriefs (0)'));
    expect(screen.getByText(/Tiers without their own line use/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add debrief for tier 1' }));
    await userEvent.type(screen.getByLabelText('Tier 1 debrief'), 'The Warden falls silent.');
    await userEvent.click(screen.getByRole('button', { name: 'Add debrief for tier 2' }));

    expect(latest.value.debriefs).toEqual({ '1': 'The Warden falls silent.', '2': '' });
    expect(screen.getByLabelText('Tier 2 debrief')).toHaveAttribute('placeholder', base.ui.tier.debriefMessage.replace('{order}', '2').replace('{points}', '100'));

    await userEvent.click(screen.getByRole('button', { name: 'Remove tier 1 debrief' }));
    expect(latest.value.debriefs).toEqual({ '2': '' });
    expect(screen.getByRole('button', { name: 'Add debrief for tier 1' })).toBeInTheDocument();
  });
});
