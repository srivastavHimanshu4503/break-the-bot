import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { api, assetUrl, type EventInfo } from '@/lib/api';
import { buildEventConfig, type EventConfig } from '@/lib/event-config';
import { EventConfigContext } from '@/lib/experience-context';
import { packSlides } from '@/experience/assets';
import { activeExperiencePack } from '@/experience';

const spiderSlides = packSlides(activeExperiencePack);

import { EventProloguePage } from './EventProloguePage';

const event: EventInfo = {
  id: 'e1', name: 'Jungle', status: 'live', starts_at: null, ends_at: null, story: null,
};

function renderWith(config: EventConfig) {
  vi.spyOn(api, 'event').mockResolvedValue(event);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <EventConfigContext.Provider value={config}>
        <Router hook={memoryLocation({ path: '/events/e1/prologue' }).hook}>
          <EventProloguePage />
        </Router>
      </EventConfigContext.Provider>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('EventProloguePage', () => {
  it("shows the event's uploaded slides and prologue title", async () => {
    const first = 'a'.repeat(64);
    const second = 'b'.repeat(64);
    renderWith(
      buildEventConfig({
        story: { prologueTitle: 'Base Camp' },
        prologueSlides: [
          { title: 'The jungle wakes', image: first },
          { title: 'Find the idol', image: second },
        ],
      }),
    );

    const slide = await screen.findByRole('img', { name: 'The jungle wakes' });
    expect(slide).toHaveAttribute('src', assetUrl(first));
    expect(screen.getByText('Base Camp')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /next/i }));

    expect(await screen.findByRole('img', { name: 'Find the idol' })).toHaveAttribute('src', assetUrl(second));
    expect(screen.getByRole('button', { name: /begin mission/i })).toBeInTheDocument();
  });

  it("uses the base pack's bundled slides when the event has none", async () => {
    renderWith(buildEventConfig(null));

    expect(await screen.findByRole('img', { name: spiderSlides[0].title })).toHaveAttribute(
      'src',
      spiderSlides[0].image,
    );
  });
});
