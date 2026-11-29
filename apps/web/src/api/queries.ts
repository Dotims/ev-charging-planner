import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './client';
import type { BestWindow, Charger, DailyMix, NewReservation, Reservation, Timeline } from './types';

const FIVE_MINUTES = 5 * 60 * 1000;

export const useDailyMix = () =>
  useQuery({
    queryKey: ['energy', 'daily-mix'],
    queryFn: () => api<DailyMix>('/api/energy/daily-mix'),
    staleTime: FIVE_MINUTES,
  });

export const useTimeline = () =>
  useQuery({
    queryKey: ['energy', 'timeline'],
    queryFn: () => api<Timeline>('/api/energy/timeline'),
    staleTime: FIVE_MINUTES,
  });

export const useBestWindow = (hours: number) =>
  useQuery({
    queryKey: ['energy', 'best-window', hours],
    queryFn: () => api<BestWindow>(`/api/energy/best-window?hours=${hours}`),
    staleTime: FIVE_MINUTES,
    placeholderData: keepPreviousData,
  });

export const useChargers = () =>
  useQuery({
    queryKey: ['chargers'],
    queryFn: async () => (await api<{ chargers: Charger[] }>('/api/chargers')).chargers,
    staleTime: Infinity,
  });

export const useReservationsBetween = (range: { from: string; to: string } | null) =>
  useQuery({
    queryKey: ['reservations', 'range', range?.from, range?.to],
    queryFn: async () =>
      (
        await api<{ reservations: Reservation[] }>(
          `/api/reservations?from=${encodeURIComponent(range!.from)}&to=${encodeURIComponent(range!.to)}`,
        )
      ).reservations,
    enabled: range !== null,
    placeholderData: keepPreviousData,
  });

export const useMyReservations = () =>
  useQuery({
    queryKey: ['reservations', 'mine'],
    queryFn: async () =>
      (await api<{ reservations: Reservation[] }>('/api/reservations/mine')).reservations,
  });

export function useCreateReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: NewReservation) =>
      api<Reservation>('/api/reservations', { method: 'POST', body }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['reservations'] }),
  });
}

export function useCancelReservation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<void>(`/api/reservations/${id}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['reservations'] }),
  });
}
