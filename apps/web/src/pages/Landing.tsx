import { FormEvent, useEffect, useRef, useState } from 'react';
import BrandMark from '../components/brand/BrandMark';
import { Link, useNavigate } from 'react-router-dom';
import PageMeta from '../components/PageMeta';
import { QrCode, Nfc, Link2, Mail, ArrowRight } from 'lucide-react';
import QRCode from 'qrcode';
import gsap from 'gsap';
import CardPreview from '../components/card/CardPreview';
import { useInertUntilReady } from '../hooks/useInertUntilReady';
import { useAuthStore } from '../stores/authStore';
import { PUBLIC_HOST } from '../config/site';
import { Board, Row } from './landing/board';
import Pressed from './landing/Pressed';
import Prices from './landing/Prices';
import { useLobbyMotion } from './landing/useLobbyMotion';
import './landing/landing.css';

/* The live demo accounts created at startup (apps/api/src/index.ts). */
const tenants = [
  { name: 'Sarah Chen', kind: 'Personal · Free', username: 'sarahchen' },
  { name: 'Bella Cucina', kind: 'Business · Plus', username: 'bellacucina' },
  { name: 'Luminous', kind: 'Business · Plus', username: 'luminous' },
];

/* Bella Cucina's real demo card, shown on the phone. */
const bella = {
  displayName: 'Marco Rossi',
  title: 'Owner & Head Chef',
  company: 'Bella Cucina',
  location: 'New York, NY',
  bio: 'We bring authentic Italian flavors to the heart of Manhattan. Family recipes passed down three generations, made with locally sourced ingredients.',
  avatarUrl: null,
  theme: 'sunset' as const,
  cardType: 'business' as const,
  showBadge: false,
  username: 'bellacucina',
  services: [
    {
      id: 'svc1',
      name: 'Dine-In Experience',
      description: 'Authentic Italian dining with handmade pasta and wood-fired pizza',
      price: '$$',
      icon: 'heart',
    },
    {
      id: 'svc2',
      name: 'Private Events',
      description: 'Host your celebration in our private dining room for up to 40 guests',
      price: 'From $2,500',
      icon: 'briefcase',
    },
    {
      id: 'svc3',
      name: 'Catering',
      description: 'Full-service Italian catering for corporate events and weddings',
      price: 'From $45/person',
      icon: 'shopping-bag',
    },
    {
      id: 'svc4',
      name: 'Cooking Classes',
      description: 'Learn to make fresh pasta and classic Italian dishes with Chef Marco',
      price: '$120/person',
      icon: 'book-open',
    },
  ],
  customLinks: [
    {
      id: 'lnk1',
      title: 'Reserve a Table',
      url: 'https://bellacucina.nyc/reserve',
      icon: 'calendar',
    },
    { id: 'lnk2', title: 'View Our Menu', url: 'https://bellacucina.nyc/menu', icon: 'menu' },
  ],
};

const faqs = [
  {
    q: 'Is Cardova really free?',
    a: 'Yes. You get a fully functional digital card with custom username, social links, QR code, analytics, bio templates, and 10 AI bio generations — completely free, forever.',
  },
  {
    q: 'What do I get with a paid plan?',
    a: 'More cards, your own custom domain, teams, unlimited AI writing, AI bio improvement, the premium themes (Neon, Sunset, Ocean), and no "Powered by Cardova" badge on your card.',
  },
  {
    q: 'Can I use my own domain?',
    a: 'Yes, on any paid plan. Point a CNAME record for your domain to cardova.net, verify it from the card editor, and your domain opens your card. Every card is also available at cardova.net/username.',
  },
  {
    q: 'Can I have multiple cards?',
    a: 'The Free plan includes one card. Plus goes up to 10, Turbo up to 30, and Business has no limit — for example a personal card and one for each business — each with its own link, QR code, analytics and leads.',
  },
  {
    q: 'Can I change or cancel my plan?',
    a: 'Yes. Upgrade, downgrade or cancel anytime from the Billing page. A cancelled plan stays active until the end of the period you paid for.',
  },
  {
    q: 'Is my data safe?',
    a: 'We never sell your data, and you can delete your account and everything in it at any time from Settings.',
  },
];

const steps = [
  {
    n: '1',
    title: 'Put your name up',
    text: 'Sign up with your name and email. Your card is ready at its own address the moment you confirm.',
    row: ['Takes', 'One minute'],
  },
  {
    n: '2',
    title: 'Fill in the card',
    text: 'Photo, title, bio, links. Switch to a business card for services, opening hours, a gallery and a lead form. Templates and AI help with the bio.',
    row: ['Card types', 'Personal · Business'],
  },
  {
    n: '3',
    title: 'Hand it to everyone',
    text: 'Show the QR code, tap an NFC tag, paste the link, sign your emails with it. People save your contact with one tap.',
    row: ['Shared by', 'QR · NFC · Link · Email'],
  },
  {
    n: '4',
    title: 'See who came in',
    text: 'Every view is counted by where it came from, every link click is logged, and messages from the form land in your Leads inbox.',
    row: ['You get', 'Views · Clicks · Leads'],
  },
];

function slugFor(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'yourname';
}

function NameForm({ id, cta }: { id: string; cta: string }) {
  const navigate = useNavigate();
  const [value, setValue] = useState('');
  const untilReady = useInertUntilReady();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    navigate('/register', { state: { name: value.trim() } });
  };
  return {
    value,
    setValue,
    form: (
      <form className="lb-rail" onSubmit={submit} {...untilReady}>
        <label htmlFor={id} className="sr-only">
          Your name
        </label>
        <input
          id={id}
          value={value}
          maxLength={28}
          autoComplete="name"
          placeholder="Type your name to see your card"
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="submit" className="lb-btn-brass" data-magnet="0.2">
          {cta}
        </button>
      </form>
    ),
  };
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLSpanElement>(null);
  const { user } = useAuthStore();
  const [scrolled, setScrolled] = useState(false);
  const [qr, setQr] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const hero = NameForm({ id: 'hero-name', cta: 'Claim this card' });
  const final = NameForm({ id: 'final-name', cta: 'Put it up' });
  const name = hero.value.trim();
  const slug = slugFor(name);

  useLobbyMotion(root);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // A real, scannable QR code for the address the visitor is typing.
  useEffect(() => {
    const t = setTimeout(() => {
      QRCode.toString(`https://${PUBLIC_HOST}/${slug}`, {
        type: 'svg',
        margin: 0,
        errorCorrectionLevel: 'M',
        color: { dark: '#131312', light: '#f2efe7' },
      })
        .then(setQr)
        .catch(() => setQr(''));
    }, 120);
    return () => clearTimeout(t);
  }, [slug]);

  // The newest letter of the typed name drops onto the board.
  useEffect(() => {
    const last = nameRef.current?.querySelectorAll('.lb-l');
    if (!last?.length || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    gsap.from(last[last.length - 1], {
      y: -26,
      scale: 1.4,
      opacity: 0,
      filter: 'blur(4px)',
      duration: 0.5,
      ease: 'expo.out',
    });
  }, [name.length]);

  const strip = [
    'Share',
    'Save',
    'Capture',
    'See who looked',
    'QR',
    'NFC',
    'Link',
    'Email signature',
  ];

  return (
    <div className="lb" ref={root}>
      <PageMeta
        title="Cardova — Your Digital Business Card"
        description="A digital business card with your contact details, links, services and a lead form, shared by QR code, NFC tap or link. Free to start."
        path="/"
      />
      <div className="lb-grain" aria-hidden="true" />
      <div className="lb-light" aria-hidden="true" />

      <header className={`lb-nav ${scrolled ? 'scrolled' : ''}`}>
        <div className="lb-nav-in">
          <Link to="/" className="lb-logo" aria-label="Cardova home">
            <BrandMark />
          </Link>
          <ul className="lb-links">
            <li className="hide">
              <Link to="/directory">Directory</Link>
            </li>
            <li className="hide">
              <a href="#pricing">Pricing</a>
            </li>
            {user ? (
              <li>
                <Link to="/dashboard" className="lb-signup">
                  Dashboard
                </Link>
              </li>
            ) : (
              <>
                <li>
                  <Link to="/login">Log in</Link>
                </li>
                <li>
                  <Link to="/register" className="lb-signup">
                    Sign up
                  </Link>
                </li>
              </>
            )}
          </ul>
        </div>
      </header>

      <main>
        {/* Hero: the lobby board */}
        <section className="lb-hero">
          <div className="lb-side left" aria-hidden="true" />
          <div className="lb-side right" aria-hidden="true" />
          <div className="lb-hero-in">
            <Board flip={false}>
              <h1 className="lb-h1 lb-letters">
                <Pressed text="Put your name on the board" />
              </h1>
              <div className="lb-row" aria-live="polite">
                <span ref={nameRef}>
                  {name ? (
                    <Pressed text={name} seed={90} />
                  ) : (
                    <span className="lb-name-ph">Your name</span>
                  )}
                </span>
                <span className="lb-lead" />
                <span>
                  {PUBLIC_HOST}/{slug}
                </span>
              </div>
              <Row dim left="Share" right="QR · NFC · Link" flap={false} />
              <Row dim left="Capture" right="Leads & contacts" flap={false} />
              <Row dim left="See" right="Who viewed your card" flap={false} />
              <div className="lb-qr" aria-hidden="true">
                <div dangerouslySetInnerHTML={{ __html: qr }} />
                <small>Scan me</small>
              </div>
              {hero.form}
            </Board>
            <p className="lb-hero-note">
              A digital business card with your contact details, links, services and a lead form,
              shared by QR code, NFC tap or link. Free to start.
            </p>
          </div>
        </section>

        {/* Moving letter strip */}
        <div className="lb-strip" aria-hidden="true">
          <div className="lb-strip-track">
            {[0, 1].map((k) => (
              <div key={k} style={{ display: 'flex' }}>
                {strip.map((w) => (
                  <span key={w + k}>
                    {w} <i>·</i>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* Live demo cards */}
        <section className="lb-sec lb-tenants" id="directory">
          <h2 className="lb-h2">
            <Pressed text="Already on the board" />
          </h2>
          <p className="lb-lede">
            Three live cards you can open right now: a personal card on the Free plan and two Plus
            business cards.
          </p>
          <Board>
            {tenants.map((t) => (
              <Link key={t.username} to={`/${t.username}`} className="lb-tenant">
                <span className="who">
                  <span data-flap="">{t.name}</span>
                  <span className="lb-lead" />
                </span>
                <span className="kind" data-flap="">
                  {t.kind}
                </span>
                <span className="go">Open card</span>
              </Link>
            ))}
          </Board>
        </section>

        {/* Features beside the phone */}
        <section className="lb-sec">
          <h2 className="lb-h2">
            <Pressed text="One card, every way people meet you" />
          </h2>
          <p className="lb-lede">
            Hand it over at a meeting, tap it on a phone, sign every email with it. The card keeps
            working after the handshake.
          </p>
          <div className="lb-meet">
            <div className="lb-feats">
              <div className="lb-feat">
                <h3>Shared the way you meet</h3>
                <p>Give out your card by QR code, NFC tap, a short link or your email signature.</p>
              </div>
              <div className="lb-feat">
                <h3>Saved in one tap</h3>
                <p>Visitors download your contact straight to their phone as a vCard.</p>
              </div>
              <div className="lb-feat">
                <h3>A small business page</h3>
                <p>Services, opening hours, a gallery and your links on the same card.</p>
              </div>
              <div className="lb-feat">
                <h3>Leads land in an inbox</h3>
                <p>A contact form on the card sends every message to your Leads page.</p>
              </div>
              <div className="lb-feat wide">
                <h3>You see who looked</h3>
                <p>
                  Views by source (QR, link, email) and which links people click, so you follow up
                  at the right time.
                </p>
              </div>
            </div>
            <div>
              <div className="lb-phone-wrap">
                <div className="lb-phone">
                  <div className="lb-phone-screen">
                    <div className="lb-phone-notch" />
                    <div className="lb-phone-scroll">
                      <div>
                        <CardPreview {...bella} />
                      </div>
                    </div>
                  </div>
                  <div className="lb-phone-glare" />
                </div>
              </div>
              <p className="lb-phone-cap">
                Bella Cucina's live card. <Link to="/bellacucina">Open it</Link>
              </p>
            </div>
          </div>
        </section>

        {/* How it works, sideways */}
        <section className="lb-steps">
          <div className="lb-steps-head">
            <h2 className="lb-h2">
              <Pressed text="From name to card in four moves" />
            </h2>
            <p className="lb-lede">
              No design skills, no app to install. Everything happens in the browser.
            </p>
          </div>
          <div className="lb-steps-track">
            {steps.map((s) => (
              <div className="lb-step" key={s.n}>
                <Board flip={false}>
                  <span className="lb-step-n">{s.n}</span>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                  <Row left={s.row[0]} right={s.row[1]} flap={false} />
                </Board>
              </div>
            ))}
          </div>
        </section>

        {/* A business card is a small page */}
        <section className="lb-sec">
          <h2 className="lb-h2">
            <Pressed text="Built for the shop on the corner" />
          </h2>
          <p className="lb-lede">
            Switch any card to business mode and it becomes a one-page site: what you offer, what it
            costs, when you are open and how to reach you. This is the real demo card of Bella
            Cucina.
          </p>
          <div className="lb-shop">
            <Board className="lb-menu-board">
              <div className="lb-menu">
                <div className="lb-felt" style={{ boxShadow: 'none', borderRadius: 0 }}>
                  <p className="lb-menu-title" data-flap="">
                    Bella Cucina
                  </p>
                  <p className="lb-menu-sub">Owner &amp; Head Chef · New York, NY</p>
                  {bella.services.map((s) => (
                    <Row key={s.id} left={s.name} right={s.price} />
                  ))}
                </div>
                <div className="lb-menu-side">
                  {bella.customLinks.map((l) => (
                    <span key={l.id} className="lb-pill">
                      {l.title} <ArrowRight size={16} aria-hidden="true" />
                    </span>
                  ))}
                  <span className="lb-pill">
                    Send a message <ArrowRight size={16} aria-hidden="true" />
                  </span>
                  <Link to="/bellacucina" className="lb-btn-brass" data-magnet="0.2">
                    Open the card
                  </Link>
                </div>
              </div>
            </Board>
            <figure className="lb-shop-photo" data-board="">
              <img
                src="/img/nfc-counter.webp"
                alt="A customer taps a phone on a small NFC tag on a restaurant counter"
                loading="lazy"
                width="768"
                height="1152"
              />
              <figcaption>One tap on the counter opens the card.</figcaption>
            </figure>
          </div>
        </section>

        {/* Every way to share */}
        <section className="lb-sec">
          <h2 className="lb-h2">
            <Pressed text="Four ways in" />
          </h2>
          <p className="lb-lede">
            However you meet someone, there is a way to hand them your card.
          </p>
          <div className="lb-plaques">
            <div className="lb-plaque" data-magnet="0.12">
              <QrCode aria-hidden="true" />
              <h3>QR code</h3>
              <p>Download it as a PNG for print, slides or your shop window.</p>
            </div>
            <div className="lb-plaque" data-magnet="0.12">
              <Nfc aria-hidden="true" />
              <h3>NFC tag</h3>
              <p>Write your card to an NFC sticker from your phone. One tap opens it.</p>
            </div>
            <div className="lb-plaque" data-magnet="0.12">
              <Link2 aria-hidden="true" />
              <h3>Short link</h3>
              <p>{PUBLIC_HOST}/yourname, or your own domain on a paid plan.</p>
            </div>
            <div className="lb-plaque" data-magnet="0.12">
              <Mail aria-hidden="true" />
              <h3>Email signature</h3>
              <p>Copy a signature that links to your card and counts every click.</p>
            </div>
          </div>
        </section>

        <Prices />

        {/* Questions */}
        <section className="lb-sec lb-faq">
          <h2 className="lb-h2">
            <Pressed text="Questions at the desk" />
          </h2>
          <p className="lb-lede">What people ask before they put their name up.</p>
          <Board>
            {faqs.map((f, i) => (
              <div key={f.q} className={`lb-q ${openFaq === i ? 'open' : ''}`}>
                <button
                  type="button"
                  aria-expanded={openFaq === i}
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                >
                  <span data-flap="">{f.q}</span>
                  <span className="lb-lead" />
                  <span className="sign" aria-hidden="true">
                    +
                  </span>
                </button>
                <div className="lb-a">
                  <div>
                    <p>{f.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </Board>
        </section>

        {/* Last call */}
        <section className="lb-sec lb-final">
          <Board>
            <h2 className="lb-h1 lb-letters">
              <Pressed text="There is room on the board" seed={300} />
            </h2>
            <Row dim left="Your card" right="Free to start" />
            {final.form}
          </Board>
        </section>
      </main>

      <footer className="lb-foot">
        <span>Cardova · {PUBLIC_HOST}</span>
        <nav>
          <Link to="/directory">Directory</Link>
          <Link to="/terms">Terms</Link>
          <Link to="/privacy">Privacy</Link>
          <Link to="/login">Log in</Link>
        </nav>
      </footer>
    </div>
  );
}
