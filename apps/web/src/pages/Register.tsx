import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import AuthShell, { Field } from './landing/AuthShell';
import { authApi } from '../api/auth';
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    try {
      await authApi.register({ name, email, password });
      setSuccess(true);
      toast.success('Account created! Check your email.');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Registration failed';
      if (err.response?.data?.errors) {
        setErrors(
          Object.fromEntries(
            Object.entries(err.response.data.errors).map(([k, v]) => [k, (v as string[])[0]]),
          ),
        );
      } else {
        toast.error(msg);
      }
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
          title="Check your email"
          lede="One last step before your name goes up on the board."
          footer={<Link to="/login">Back to login</Link>}
        >
          <p className="lb-auth-lede lb-auth-done" data-in>
            We sent a verification link to <strong>{email}</strong>. Click the link to activate your
            account.
          </p>
        </AuthShell>
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>Sign Up — Cardova</title>
      </Helmet>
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
