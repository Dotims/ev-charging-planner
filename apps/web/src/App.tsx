import { QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import { createQueryClient } from './api/query-client';
import { Layout } from './components/Layout';
import { Skeleton } from './components/ui';
import { EnergyPage } from './features/energy/EnergyPage';

const queryClient = createQueryClient();

// The calendar is the heaviest part of the app, so it loads only when the reservations open.
const ReservationsPage = lazy(async () => ({
  default: (await import('./features/reservations/ReservationsPage')).ReservationsPage,
}));

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<EnergyPage />} />
            <Route
              path="reservations"
              element={
                <Suspense fallback={<Skeleton className="h-96" />}>
                  <ReservationsPage />
                </Suspense>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
