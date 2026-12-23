import { useEffect, useRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import BrandMark from '../../components/brand/BrandMark';
import Pressed from './Pressed';
import './landing.css';

/**
 * Login / sign-up live in the same lobby as the landing page:
 * one brass-framed felt board on the concrete wall.
 */
export default function AuthShell({
  title,
  lede,
  aside,
  children,
  footer,
}: {
  title: string;
  lede: string;
  aside?: { href: string; label: string };
  children: ReactNode;
  footer?: ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const ctx = gsap.context(() => {
      gsap.from('.lb-auth .lb-frame', {
        y: 40,
        opacity: 0,
        rotateX: 8,
        duration: 1,
        ease: 'expo.out',
      });
      gsap.from('.lb-auth h1 .lb-l', {
        y: -60,
        opacity: 0,
        filter: 'blur(6px)',
        duration: 0.8,
        ease: 'back.out(1.6)',
        stagger: 0.025,
        delay: 0.15,
      });
      gsap.from('.lb-auth [data-in]', {
        y: 14,
        opacity: 0,
        duration: 0.7,
        ease: 'expo.out',
        stagger: 0.06,
        delay: 0.4,
      });
      gsap.from('.lb-side', { opacity: 0, duration: 1.4, ease: 'power2.out' });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div className="lb lb-authpage" ref={root}>
      <div className="lb-grain" aria-hidden="true" />
      <div className="lb-light" aria-hidden="true" />
      <div className="lb-side left" aria-hidden="true" />
      <div className="lb-side right" aria-hidden="true" />

      <header className="lb-nav">
        <div className="lb-nav-in">
          <Link to="/" className="lb-logo" aria-label="Cardova home">
            <BrandMark />
          </Link>
          {aside && (
            <ul className="lb-links">
              <li>
                <Link to={aside.href} className="lb-signup">
                  {aside.label}
                </Link>
              </li>
            </ul>
          )}
        </div>
      </header>

      <main className="lb-auth">
        <div className="lb-frame">
          <span className="lb-rivet tl" />
          <span className="lb-rivet tr" />
          <span className="lb-rivet bl" />
          <span className="lb-rivet br" />
          <div className="lb-felt">
            <h1 className="lb-auth-title">
              <Pressed text={title} seed={7} />
            </h1>
            <p className="lb-auth-lede" data-in>
              {lede}
            </p>
            {children}
          </div>
        </div>
        {footer && (
          <div className="lb-auth-foot" data-in>
            {footer}
          </div>
        )}
      </main>
    </div>
  );
}

export function Field({
  label,
  error,
  hint,
  id,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
}) {
  const fid = id ?? `f-${label.toLowerCase().replace(/\W+/g, '-')}`;
  const describedBy = error ? `${fid}-err` : hint ? `${fid}-hint` : undefined;
  return (
    <div className="lb-field" data-in>
      <label htmlFor={fid}>{label}</label>
      <input id={fid} aria-invalid={!!error} aria-describedby={describedBy} {...rest} />
      {error ? (
        <p id={`${fid}-err`} className="lb-field-err">
          {error}
        </p>
      ) : hint ? (
        <p id={`${fid}-hint`} className="lb-field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
