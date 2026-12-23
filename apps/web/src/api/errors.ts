import { isAxiosError } from 'axios';

interface ApiErrorBody {
  message?: string;
  /** Validation messages keyed by field name. */
  errors?: Record<string, string[]>;
}

/** Message the API sent back, or `fallback` when the request failed without one. */
export function getErrorMessage(err: unknown, fallback: string): string {
  return (isAxiosError<ApiErrorBody>(err) && err.response?.data?.message) || fallback;
}

/** First validation message per field, or null when the API reported none. */
export function getFieldErrors(err: unknown): Record<string, string> | null {
  const errors = isAxiosError<ApiErrorBody>(err) ? err.response?.data?.errors : undefined;
  if (!errors) return null;
  return Object.fromEntries(
    Object.entries(errors).map(([field, messages]) => [field, messages[0]]),
  );
}
