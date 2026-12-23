import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { getErrorMessage } from '../api/errors';

interface TeamActionOptions<TArgs, TResult> {
  run: (args: TArgs) => Promise<TResult>;
  success: string | ((result: TResult) => string);
  failure: string;
  onDone?: () => void;
}

/** Runs a team API call, then refreshes the team data and tells the user how it went. */
export function useTeamAction<TArgs = void, TResult = unknown>({
  run,
  success,
  failure,
  onDone,
}: TeamActionOptions<TArgs, TResult>) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: run,
    onSuccess: (result) => {
      onDone?.();
      queryClient.invalidateQueries({ queryKey: ['team'] });
      queryClient.invalidateQueries({ queryKey: ['team-invites'] });
      toast.success(typeof success === 'function' ? success(result) : success);
    },
    onError: (err) => toast.error(getErrorMessage(err, failure)),
  });
}
