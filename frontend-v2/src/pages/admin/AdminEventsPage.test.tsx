import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { ToastProvider } from '@/components/ToastProvider';
import { DEFAULT_PACK_ID } from '@/experience';
import { api, type EventInfo } from '@/lib/api';

import { AdminEventsPage } from './AdminEventsPage';

const IMAGE = 'a'.repeat(64);

const jungle: EventInfo = {
  id: 'e1', name: 'Jungle', status: 'draft', starts_at: null, ends_at: null, story: 'Find the idol.',
  experience: { basePack: 'spider', story: { title: 'Jungle Run' }, prologueSlides: [{ title: 'Wake', image: IMAGE }] },
};

function renderPage(events: EventInfo[] = []) {
  vi.spyOn(api, 'adminEvents').mockResolvedValue(events);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <Router hook={memoryLocation({ path: '/admin/events' }).hook}>
          <AdminEventsPage />
        </Router>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('AdminEventsPage experience pack', () => {
  it('creates an event with its pack in one request', async () => {
    const create = vi.spyOn(api, 'createEvent').mockResolvedValue({ ...jungle, id: 'new' });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /create event/i }));
    await userEvent.type(screen.getByPlaceholderText('e.g. Global Championship 2027'), 'Jungle');
    await userEvent.type(screen.getByLabelText('Title'), 'Jungle Run');
    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
    expect(create).toHaveBeenCalledWith({
      name: 'Jungle',
      story: null,
      experience: { basePack: DEFAULT_PACK_ID, story: { title: 'Jungle Run' } },
    });
  });

  it("keeps the event's pack when only the name is edited", async () => {
    const update = vi.spyOn(api, 'updateEvent').mockResolvedValue(jungle);
    renderPage([jungle]);

    await userEvent.click(await screen.findByRole('button', { name: /edit/i }));
    const name = screen.getByDisplayValue('Jungle');
    await userEvent.clear(name);
    await userEvent.type(name, 'Jungle II');
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenCalledWith('e1', expect.objectContaining({
      name: 'Jungle II',
      story: 'Find the idol.',
      experience: jungle.experience,
    }));
  });

  it('does not save while a slide has no title', async () => {
    const update = vi.spyOn(api, 'updateEvent');
    renderPage([jungle]);

    await userEvent.click(await screen.findByRole('button', { name: /edit/i }));
    await userEvent.clear(screen.getByLabelText('Slide 1 title'));
    await userEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    expect((await screen.findAllByText('Slide 1 needs a title.')).length).toBeGreaterThan(0);
    expect(update).not.toHaveBeenCalled();
  });
});

describe('AdminEventsPage unused images', () => {
  it('asks first, then deletes unused images and reports what was freed', async () => {
    const cleanup = vi.spyOn(api, 'cleanupAssets').mockResolvedValue({ deleted: 3, freed_bytes: 3 * 1024 * 1024 });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Unused Images' }));
    expect(screen.getByRole('heading', { name: 'Delete Unused Images' })).toBeInTheDocument();
    expect(screen.getByText(/Images uploaded in the last 24 hours are kept\./)).toBeInTheDocument();
    expect(cleanup).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(cleanup).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('Deleted 3 unused images (3.0 MB freed).')).toBeInTheDocument();
  });

  it('says so when there is nothing to delete', async () => {
    vi.spyOn(api, 'cleanupAssets').mockResolvedValue({ deleted: 0, freed_bytes: 0 });
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Unused Images' }));
    await userEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    expect(await screen.findByText('No unused images to delete.')).toBeInTheDocument();
  });

  it('does nothing when the admin cancels', async () => {
    const cleanup = vi.spyOn(api, 'cleanupAssets');
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: 'Delete Unused Images' }));
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(cleanup).not.toHaveBeenCalled();
  });
});
