import { AlertCircle } from 'lucide-react';

/** A problem that stays on screen, next to what caused it, until the next attempt. */
export default function FormError({ message }: { message: string | null | undefined }) {
  if (!message) return null;
  return (
    <p
      role="alert"
      className="flex items-start gap-2 p-3 bg-red-950/40 border border-red-900 rounded-lg text-sm text-red-300"
    >
      <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
      {message}
    </p>
  );
}
