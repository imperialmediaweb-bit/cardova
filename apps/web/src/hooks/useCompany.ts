import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { companyApi } from '../api/company';
import { getErrorMessage } from '../api/errors';

/** The signed-in person's company; null when they have none. */
export const useCompany = () => useQuery({ queryKey: ['company', 'me'], queryFn: companyApi.get });

export const useStructure = (enabled = true) =>
  useQuery({ queryKey: ['company', 'structure'], queryFn: companyApi.getStructure, enabled });

interface ActionOptions<TArgs, TResult> {
  run: (args: TArgs) => Promise<TResult>;
  /** Shown when it works; leave out to stay quiet. */
  success?: string | ((result: TResult) => string);
  onDone?: (result: TResult) => void;
}

/** Runs a company change, refreshes everything about the company and reports how it went. */
export function useCompanyAction<TArgs = void, TResult = unknown>({
  run,
  success,
  onDone,
}: ActionOptions<TArgs, TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['company'] });
      queryClient.invalidateQueries({ queryKey: ['cards'] });
      if (success) toast.success(typeof success === 'function' ? success(result) : success);
      onDone?.(result);
    },
    onError: (err) => toast.error(getErrorMessage(err, 'Something went wrong. Please try again.')),
  });
}
