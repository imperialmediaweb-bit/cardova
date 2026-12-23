import { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { authApi } from '../api/auth';
import { companyApi } from '../api/company';
import { getErrorMessage, getFieldErrors } from '../api/errors';
import FormError from '../components/ui/FormError';
import { useAuthStore } from '../stores/authStore';
import AuthShell, { Field } from './landing/AuthShell';

/** Where an invitation link lands: join with your account, or create one on the spot. */
export default function Join() {
  const { token = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { user, setAuth, logout } = useAuthStore();
  const [name, setName] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checkEmail, setCheckEmail] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const {
    data: invite,
    isLoading,
    error,
  } = useQuery({
    queryKey: ['join', token],
    queryFn: () => companyApi.previewJoin(token),
    retry: false,
    staleTime: Infinity,
  });
  const fullName = name ?? invite?.name ?? '';
  const loginLink = `/login?next=${encodeURIComponent(`/join/${token}`)}`;

  const joined = () => {
    // Everything the account sees has changed; the used invitation must not be asked for again.
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'join' });
    toast.success(`Welcome to ${invite?.companyName}!`);
    navigate('/dashboard');
  };

  const attempt = async (action: () => Promise<void>) => {
    setBusy(true);
    setErrors({});
    setProblem(null);
    try {
      await action();
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (fieldErrors) setErrors(fieldErrors);
      else setProblem(getErrorMessage(err, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const joinNow = () =>
    attempt(async () => {
      await companyApi.join(token);
      joined();
    });

  const decline = () => {
    if (!window.confirm(`Decline the invitation from ${invite?.companyName}?`)) return;
    attempt(async () => {
      await companyApi.declineJoin(token);
      queryClient.invalidateQueries({ queryKey: ['company'] });
      setDeclined(true);
    });
  };

  const register = (e: React.FormEvent) => {
    e.preventDefault();
    attempt(async () => {
      const account = await companyApi.registerAndJoin(token, { name: fullName, password });
      if (!account.verified) return setCheckEmail(true);
      const res = await authApi.login({ email: account.email, password });
      setAuth(res.data.data.user, res.data.data.accessToken);
      joined();
    });
  };

  const switchAccount = async () => {
    await authApi.logout().catch(() => {});
    logout();
    navigate(loginLink);
  };

  let title = 'Your invitation';
  let lede = 'One moment…';
  let body: React.ReactNode = null;

  if (declined) {
    title = 'Invitation declined';
    lede = `You will not join ${invite?.companyName}. They can invite you again if you change your mind.`;
  } else if (error) {
    title = 'Invitation not valid';
    lede = getErrorMessage(error, 'This invitation is no longer valid. Ask for a new one.');
  } else if (invite && checkEmail) {
    title = 'Check your email';
    lede = `Confirm ${invite.email}, then log in and accept the invitation on the Company page.`;
  } else if (invite) {
    title = `Join ${invite.companyName}`;
    lede = invite.jobTitle
      ? `You are invited as ${invite.jobTitle}, using ${invite.email}.`
      : `You are invited with ${invite.email}.`;
    if (user && user.email.toLowerCase() === invite.email.toLowerCase()) {
      body = (
        <button type="button" className="lb-btn-brass" onClick={joinNow} disabled={busy}>
          {busy ? 'Joining…' : `Join ${invite.companyName}`}
        </button>
      );
    } else if (user) {
      body = (
        <>
          <p className="lb-auth-lede">You are logged in as {user.email}.</p>
          <button type="button" className="lb-btn-brass" onClick={switchAccount}>
            Use the invited account
          </button>
        </>
      );
    } else {
      body = (
        <form onSubmit={register}>
          <Field
            label="Full Name"
            autoComplete="name"
            value={fullName}
            onChange={(e) => setName(e.target.value)}
            error={errors.name}
            required
          />
          <Field
            label="Choose a password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
            hint="Min 8 characters, 1 uppercase, 1 number"
            error={errors.password}
            required
            minLength={8}
          />
          <button type="submit" className="lb-btn-brass" disabled={busy}>
            {busy ? 'Creating account…' : 'Create account and join'}
          </button>
        </form>
      );
    }
  }

  return (
    <>
      <Helmet>
        <title>Join your company — Cardova</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </Helmet>
      <AuthShell
        title={title}
        lede={lede}
        footer={
          !user &&
          !declined && (
            <>
              Already have an account? <Link to={loginLink}>Log in to join</Link>
            </>
          )
        }
      >
        {isLoading ? null : body}
        <FormError message={problem} />
        {body && (
          <button
            type="button"
            className="lb-auth-lede underline underline-offset-4"
            onClick={decline}
            disabled={busy}
          >
            Decline invitation
          </button>
        )}
      </AuthShell>
    </>
  );
}
