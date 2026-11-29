import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { NewReservation } from '../../api/types';
import { NOW, chargers, timeline } from '../../test/fixtures';
import { atTime, renderWithApp } from '../../test/render';
import { server } from '../../test/server';
import { ReservationForm } from './ReservationForm';

const posted: NewReservation[] = [];

beforeEach(async () => {
  await atTime(NOW);
  posted.length = 0;
  server.use(http.get('/api/energy/timeline', () => HttpResponse.json(timeline)));
});

function answerWith(...responses: Response[]) {
  server.use(
    http.post('/api/reservations', async ({ request }) => {
      const body = (await request.json()) as NewReservation;
      posted.push(body);
      return responses.shift() ?? HttpResponse.json({}, { status: 500 });
    }),
  );
}

const booked = (body: NewReservation, hoursEnd: string) =>
  HttpResponse.json(
    {
      id: crypto.randomUUID(),
      ...body,
      end: hoursEnd,
      status: 'upcoming',
      mine: true,
      createdAt: NOW,
    },
    { status: 201 },
  );

describe('the reservation form', () => {
  it('books the window it was sent from and shows its forecast', async () => {
    answerWith(
      booked({ chargerId: 1, start: '2026-11-30T01:00:00Z', hours: 2 }, '2026-11-30T03:00:00Z'),
    );
    renderWithApp(
      <ReservationForm
        chargers={chargers}
        prefill={{ start: '2026-11-30T01:00:00.000Z', hours: 2, fromWindow: true }}
      />,
    );
    expect(screen.getByText('Termin: jutro 01:00–03:00 (czas UK)')).toBeInTheDocument();
    expect(
      await screen.findByText('Prognoza na ten termin: 72% czystej energii.'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Zarezerwuj' }));
    await screen.findByRole('button', { name: 'Zarezerwuj' });
    expect(posted).toEqual([{ chargerId: 1, start: '2026-11-30T01:00:00Z', hours: 2 }]);
  });

  it('explains a taken slot and books the next free time it offers', async () => {
    answerWith(
      HttpResponse.json(
        {
          error: {
            code: 'SLOT_TAKEN',
            message: 'taken',
            details: {
              conflicts: [{ start: '2026-11-30T00:00:00.000Z', end: '2026-11-30T02:00:00.000Z' }],
              nextFreeStart: '2026-11-30T02:00:00.000Z',
              freeChargerIds: [2],
            },
          },
        },
        { status: 409 },
      ),
      booked({ chargerId: 1, start: '2026-11-30T02:00:00Z', hours: 2 }, '2026-11-30T04:00:00Z'),
    );
    renderWithApp(
      <ReservationForm
        chargers={chargers}
        prefill={{ start: '2026-11-30T01:00:00.000Z', hours: 2 }}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Zarezerwuj' }));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent("LDN-01 King's Cross Hub jest w tym czasie zajęta");
    expect(alert).toHaveTextContent('Zajęte: jutro 00:00–02:00 (czas UK).');
    expect(alert).toHaveTextContent('MAN-02 · Piccadilly Station');
    expect(alert).not.toHaveTextContent('EDI-03');

    await userEvent.click(
      screen.getByRole('button', { name: /Weź najbliższy wolny termin: jutro 02:00–04:00/ }),
    );
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Zarezerwuj' }));
    await screen.findByRole('button', { name: 'Zarezerwuj' });
    expect(posted.at(-1)).toEqual({ chargerId: 1, start: '2026-11-30T02:00:00Z', hours: 2 });
  });

  it('switches to a free charger from the same message', async () => {
    answerWith(
      HttpResponse.json(
        {
          error: {
            code: 'SLOT_TAKEN',
            message: 'taken',
            details: {
              conflicts: [],
              nextFreeStart: '2026-11-30T05:00:00.000Z',
              freeChargerIds: [3],
            },
          },
        },
        { status: 409 },
      ),
    );
    renderWithApp(
      <ReservationForm
        chargers={chargers}
        prefill={{ start: '2026-11-30T01:00:00.000Z', hours: 2 }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Zarezerwuj' }));
    await userEvent.click(await screen.findByRole('button', { name: 'EDI-03 · Leith Docks' }));
    expect(screen.getByRole('radio', { name: /EDI-03/ })).toBeChecked();
  });

  it('does not send a time that has passed', async () => {
    answerWith();
    renderWithApp(
      <ReservationForm
        chargers={chargers}
        prefill={{ start: '2026-11-29T08:00:00.000Z', hours: 1 }}
      />,
    );
    expect(
      screen.getByText('Ten termin już minął, wybierz późniejszą godzinę.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Zarezerwuj' })).toBeDisabled();
  });

  it('shows the server message for other errors', async () => {
    answerWith(
      HttpResponse.json({ error: { code: 'START_NOT_ON_GRID', message: 'x' } }, { status: 400 }),
    );
    renderWithApp(
      <ReservationForm
        chargers={chargers}
        prefill={{ start: '2026-11-30T01:00:00.000Z', hours: 1 }}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Zarezerwuj' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Rezerwacja zaczyna się o pełnej godzinie albo wpół do.',
    );
  });
});
