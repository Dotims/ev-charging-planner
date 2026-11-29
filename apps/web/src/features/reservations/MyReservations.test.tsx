import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Reservation } from '../../api/types';
import { NOW, chargers } from '../../test/fixtures';
import { atTime, renderWithApp } from '../../test/render';
import { server } from '../../test/server';
import { MyReservations } from './MyReservations';

const ID = '7c3f6c1e-2b4a-4d8e-9f10-1a2b3c4d5e6f';
let mine: Reservation[];
const deleted: string[] = [];

beforeEach(async () => {
  await atTime(NOW);
  deleted.length = 0;
  mine = [
    {
      id: ID,
      chargerId: 2,
      start: '2026-11-30T10:00:00.000Z',
      end: '2026-11-30T12:00:00.000Z',
      hours: 2,
      status: 'upcoming',
      mine: true,
      createdAt: NOW,
    },
    {
      id: 'old',
      chargerId: 1,
      start: '2026-11-20T10:00:00.000Z',
      end: '2026-11-20T11:00:00.000Z',
      hours: 1,
      status: 'finished',
      mine: true,
      createdAt: NOW,
    },
  ];
  server.use(
    http.get('/api/reservations/mine', () => HttpResponse.json({ reservations: mine })),
    http.delete('/api/reservations/:id', ({ params }) => {
      deleted.push(String(params.id));
      mine = mine.map((r) => (r.id === params.id ? { ...r, status: 'cancelled' } : r));
      return new HttpResponse(null, { status: 204 });
    }),
  );
});

describe('my reservations', () => {
  it('lists the active ones and keeps the rest in the history', async () => {
    renderWithApp(<MyReservations chargers={chargers} />);
    expect(await screen.findByText('MAN-02 · Piccadilly Station')).toBeInTheDocument();
    expect(screen.getByText('Historia (1)')).toBeInTheDocument();
  });

  it('cancels only after the confirmation', async () => {
    renderWithApp(<MyReservations chargers={chargers} />);
    await userEvent.click(await screen.findByRole('button', { name: 'Anuluj' }));
    expect(
      screen.getByText(
        'MAN-02, jutro 10:00–12:00 (czas UK). Termin od razu zwolni się dla innych.',
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Zostaw' }));
    expect(deleted).toEqual([]);

    await userEvent.click(screen.getByRole('button', { name: 'Anuluj' }));
    await userEvent.click(screen.getByRole('button', { name: 'Tak, anuluj' }));
    expect(await screen.findByText('Historia (2)')).toBeInTheDocument();
    expect(deleted).toEqual([ID]);
  });
});
