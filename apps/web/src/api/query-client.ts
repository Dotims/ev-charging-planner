import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

// A request the server refused (4xx) gives the same answer when repeated, so only the rest is retried.
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: (count, error) =>
          !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}
