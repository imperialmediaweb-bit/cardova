import React from 'react';
import type { QueryClient } from '@tanstack/react-query';
import { QueryClientProvider } from '@tanstack/react-query';
import { HelmetProvider } from 'react-helmet-async';
import { Toaster } from 'react-hot-toast';
import App from './App';
import ErrorBoundary from './components/layout/ErrorBoundary';

interface RootProps {
  queryClient: QueryClient;
  /** The browser or the server router around the app. */
  router: (children: React.ReactNode) => React.ReactNode;
  /** Customer domain the page was opened on, if it is not one of ours. */
  customDomain: string | null;
  helmetContext?: object;
}

/** The whole app. The browser and the server render exactly the same tree. */
export default function Root({ queryClient, router, customDomain, helmetContext }: RootProps) {
  return (
    <React.StrictMode>
      <HelmetProvider context={helmetContext}>
        <QueryClientProvider client={queryClient}>
          {router(
            <>
              <ErrorBoundary>
                <App customDomain={customDomain} />
              </ErrorBoundary>
              <Toaster
                position="top-right"
                toastOptions={{
                  duration: 4000,
                  // Errors ask for something to be done, so they stay long enough to be read.
                  error: { duration: 10000 },
                  style: {
                    background: '#18181b',
                    color: '#fafafa',
                    borderRadius: '8px',
                    // Messages sit over the menu: let clicks through, and never stay up under the mouse.
                    pointerEvents: 'none',
                  },
                }}
              />
            </>,
          )}
        </QueryClientProvider>
      </HelmetProvider>
    </React.StrictMode>
  );
}
