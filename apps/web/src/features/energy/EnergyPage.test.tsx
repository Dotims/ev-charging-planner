import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { NOW, bestWindow, dailyMix, timeline } from '../../test/fixtures';
import { atTime, renderWithApp } from '../../test/render';
import { server } from '../../test/server';
import { EnergyPage } from './EnergyPage';

const asked: number[] = [];

beforeEach(async () => {
  await atTime(NOW);
  asked.length = 0;
  server.use(
    http.get('/api/energy/daily-mix', () => HttpResponse.json(dailyMix)),
    http.get('/api/energy/timeline', () => HttpResponse.json(timeline)),
    http.get('/api/energy/best-window', ({ request }) => {
      const hours = Number(new URL(request.url).searchParams.get('hours'));
      asked.push(hours);
      return HttpResponse.json(bestWindow(hours));
    }),
  );
});

describe('the energy page', () => {
  it('shows the cleanest window for three hours with its share and the comparison', async () => {
    renderWithApp(<EnergyPage />);
    expect(await screen.findByText('jutro 01:00–04:00')).toBeInTheDocument();
    const clean = screen.getByText('Czysta energia').parentElement!;
    expect(within(clean).getByText('84%')).toBeInTheDocument();
    expect(screen.getByText(/o 15 p\.p\. więcej niż średnio/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Zarezerwuj ładowarkę/ })).toHaveAttribute(
      'href',
      '/reservations?start=2026-11-30T01%3A00%3A00.000Z&hours=3',
    );
  });

  it('asks again when another charging time is picked', async () => {
    renderWithApp(<EnergyPage />);
    await screen.findByText('jutro 01:00–04:00');
    await userEvent.click(screen.getByRole('radio', { name: '1 godzina' }));
    expect(await screen.findByText('jutro 01:00–02:00')).toBeInTheDocument();
    expect(asked).toEqual([3, 1]);
  });

  it('marks the cleanest day and tells which day has only part of its data', async () => {
    renderWithApp(<EnergyPage />);
    const tomorrow = await screen.findByRole('listitem', { name: /^Jutro/ });
    expect(within(tomorrow).getByText('Najczystszy')).toBeInTheDocument();
    expect(within(tomorrow).getByText('72%')).toBeInTheDocument();
    const later = screen.getByRole('listitem', { name: /^Pojutrze/ });
    expect(
      within(later).getByText(/Prognoza sięga do 09:00 \(18 z 48 półgodzin\)/),
    ).toBeInTheDocument();
    expect(within(later).queryByText('Najczystszy')).not.toBeInTheDocument();
    expect(
      screen.getByText('Jutro sieć będzie najczystsza: średnio 72% czystej energii.'),
    ).toBeInTheDocument();
  });

  it('explains a window that does not fit the forecast and an API that is down', async () => {
    server.use(
      http.get('/api/energy/best-window', () =>
        HttpResponse.json({ error: { code: 'NO_WINDOW', message: 'x' } }, { status: 404 }),
      ),
      http.get('/api/energy/daily-mix', () =>
        HttpResponse.json(
          { error: { code: 'UPSTREAM_UNAVAILABLE', message: 'x' } },
          { status: 502 },
        ),
      ),
    );
    renderWithApp(<EnergyPage />);
    expect(
      await screen.findByText(/Prognoza nie ma teraz 3 h ciągłych danych/),
    ).toBeInTheDocument();
    expect(
      await screen.findByText(/API z danymi o energii chwilowo nie odpowiada/),
    ).toBeInTheDocument();
  });
});
