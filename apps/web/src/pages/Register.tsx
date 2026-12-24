import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import PageMeta from '../components/PageMeta';
import AuthShell, { Field } from './landing/AuthShell';
import { authApi } from '../api/auth';
import { getErrorMessage, getFieldErrors } from '../api/errors';
import toast from 'react-hot-toast';

export default function Register() {
  // A name typed on the landing page board arrives here prefilled.
  const location = useLocation();
  const [name, setName] = useState<string>(
    (location.state as { name?: string } | null)?.name ?? '',
  );
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const [emailed, setEmailed] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    try {
      const { data } = await authApi.register({ name, email, password });
      setEmailed(data.emailed);
      setSuccess(true);
      toast.success(data.emailed ? 'Account created! Check your email.' : 'Account created!');
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (fieldErrors) setErrors(fieldErrors);
      else toast.error(getErrorMessage(err, 'Registration failed'));
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <>
        <Helmet>
          <title>Check Your Email — Cardova</title>
        </Helmet>
        <AuthShell
          title={emailed ? 'Check your email' : 'Almost there'}
          lede="One last step before your name goes up on the board."
          footer={<Link to="/login">Back to login</Link>}
        >
          <p className="lb-auth-lede lb-auth-done" data-in>
            {emailed ? (
              <>
                We sent a verification link to <strong>{email}</strong>. Click the link to activate
                your account.
              </>
            ) : (
              <>
                Your account is ready, but we could not send the email to <strong>{email}</strong>.
                Wait a few minutes, then <Link to="/verify-email">ask for a new link</Link>.
              </>
            )}
          </p>
        </AuthShell>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title="Sign Up — Cardova"
        description="Create your digital business card and share it by QR code, NFC tap or link."
        path="/register"
      />
      <AuthShell
        title="Put your name up"
        lede="Your digital business card, ready in a minute. Free to start."
        aside={{ href: '/login', label: 'Log in' }}
        footer={
          <>
            Already have an account? <Link to="/login">Log in</Link>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
          <Field
            label="Full Name"
            autoComplete="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Jane Doe"
            error={errors.name}
            required
          />
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            error={errors.email}
            required
          />
          <Field
            label="Password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Min. 8 characters"
            error={errors.password}
            hint="Min 8 characters, 1 uppercase, 1 number"
            required
            minLength={8}
          />
          <button type="submit" className="lb-btn-brass" disabled={loading} data-in>
            {loading ? 'Creating account…' : 'Create Account'}
          </button>
        </form>
      </AuthShell>
    </>
  );
}
