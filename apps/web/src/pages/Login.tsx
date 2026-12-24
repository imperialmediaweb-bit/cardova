import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import PageMeta from '../components/PageMeta';
import AuthShell, { Field } from './landing/AuthShell';
import { authApi } from '../api/auth';
import { getErrorMessage, getFieldErrors } from '../api/errors';
import { afterLogin } from '../lib/redirect';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { setAuth } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setLoading(true);

    try {
      const res = await authApi.login({ email, password });
      setAuth(res.data.data.user);
      toast.success('Welcome back!');
      navigate(afterLogin(params));
    } catch (err) {
      const fieldErrors = getFieldErrors(err);
      if (fieldErrors) setErrors(fieldErrors);
      else toast.error(getErrorMessage(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PageMeta
        title="Log In — Cardova"
        description="Log in to update your digital business card, see who viewed it and answer your leads."
        path="/login"
      />
      <AuthShell
        title="Welcome back"
        lede="Log in to update your card, see who viewed it and answer your leads."
        aside={{ href: '/register', label: 'Sign up' }}
        footer={
          <>
            Don't have an account? <Link to="/register">Sign up</Link>
          </>
        }
      >
        <form onSubmit={handleSubmit}>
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
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            error={errors.password}
            required
          />
          <div className="lb-auth-row" data-in>
            <Link to="/forgot-password">Forgot password?</Link>
          </div>
          <button type="submit" className="lb-btn-brass" disabled={loading} data-in>
            {loading ? 'Logging in…' : 'Log In'}
          </button>
        </form>

        <div className="lb-demo" data-in>
          <p className="lb-demo-h">Try a demo account</p>
          {DEMO_ACCOUNTS.map((a) => (
            <button
              key={a.email}
              type="button"
              className={email === a.email ? 'on' : ''}
              onClick={() => {
                setEmail(a.email);
                setPassword(a.password);
              }}
              aria-label={`Fill in the ${a.name} demo account (${a.kind}, ${a.plan})`}
            >
              <span>{a.name}</span>
              <span className="lb-lead" aria-hidden="true" />
              <span className="tier">
                <span className="kind">{a.kind} · </span>
                {a.plan}
              </span>
              <span className="fill">{email === a.email ? 'Filled' : 'Fill in'}</span>
            </button>
          ))}
        </div>
      </AuthShell>
    </>
  );
}

// The three public demo accounts (created on startup). The admin account is never listed here.
const DEMO_ACCOUNTS = [
  {
    name: 'Sarah Chen',
    kind: 'Personal',
    plan: 'Free',
    email: 'sarah@demo.cardova.app',
    password: 'Demo123!',
  },
  {
    name: 'Bella Cucina',
    kind: 'Restaurant',
    plan: 'Plus',
    email: 'bella@demo.cardova.app',
    password: 'Demo123!',
  },
  {
    name: 'Luminous Digital',
    kind: 'Agency',
    plan: 'Plus',
    email: 'luminous@demo.cardova.app',
    password: 'Demo123!',
  },
];
