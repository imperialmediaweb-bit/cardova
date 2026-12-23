import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { authApi } from '../api/auth';
import { getErrorMessage } from '../api/errors';
import Navbar from '../components/layout/Navbar';
import Button from '../components/ui/Button';
import FormError from '../components/ui/FormError';

/** Opened from the notice sent to the current address when someone asks to change it. */
export default function CancelEmailChange() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const cancel = async () => {
    setBusy(true);
    setProblem(null);
    try {
      setDone((await authApi.cancelEmailChange(token)).data.message);
    } catch (err) {
      setProblem(getErrorMessage(err, 'The change could not be cancelled. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Helmet>
        <title>Cancel email change — Cardova</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <Navbar />
      <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center px-4">
        <div className="text-center max-w-md space-y-6">
          <h1 className="text-2xl font-bold text-zinc-100">
            {done ? 'Email change cancelled' : 'Keep your current email?'}
          </h1>
          <p className="text-zinc-400">
            {done || 'Someone signed in to your account asked to change its email address.'}
          </p>
          <FormError message={problem} />
          {done ? (
            <p className="text-sm text-zinc-400">
              If it was not you,{' '}
              <Link to="/forgot-password" className="text-brass-400 hover:text-brass-300">
                change your password
              </Link>{' '}
              as well.
            </p>
          ) : (
            <Button onClick={cancel} isLoading={busy} disabled={!token}>
              Cancel the email change
            </Button>
          )}
        </div>
      </div>
    </>
  );
}
