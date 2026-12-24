import { QueryClient, type QueryKey } from '@tanstack/react-query';

/** Data the server already loaded for the page, as query key and value. */
export type PageData = [QueryKey, unknown][];

export function createQueryClient(pageData: PageData = []): QueryClient {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        refetchOnWindowFocus: false,
        // Short, so that going back to a page shows what has changed meanwhile.
        staleTime: 30 * 1000,
      },
    },
  });
  // Marked as old: the page shows it at once and still asks again, which also counts card views.
  for (const [key, value] of pageData) client.setQueryData(key, value, { updatedAt: 1 });
  return client;
}
