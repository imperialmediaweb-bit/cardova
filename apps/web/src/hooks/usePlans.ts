import { useQuery } from '@tanstack/react-query';
import { plansApi } from '../api/plans';

/** Plans on sale, in display order. */
export const usePlans = () =>
  useQuery({
    queryKey: ['plans'],
    queryFn: () => plansApi.list().then((r) => r.data.data),
    staleTime: 5 * 60 * 1000,
  });
