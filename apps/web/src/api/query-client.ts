import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

// A refused request (4xx) or a missing database gives the same answer when repeated at once.
const settled = (error: unknown) =>
  error instanceof ApiError &&
  ((error.status >= 400 && error.status < 500) || error.code === 'DATABASE_UNAVAILABLE');

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, error) => !settled(error) && count < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}
