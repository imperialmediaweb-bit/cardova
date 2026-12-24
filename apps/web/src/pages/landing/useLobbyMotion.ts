import { RefObject, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/** Split-flap style: characters cycle through letters and settle left to right. */
function scramble(el: HTMLElement, duration = 0.9) {
  const final = el.dataset.text ?? el.textContent ?? '';
  el.dataset.text = final;
  const state = { p: 0 };
  return gsap.to(state, {
    p: 1,
    duration,
    ease: 'power2.out',
    onUpdate: () => {
      const settled = Math.floor(state.p * final.length);
      let out = final.slice(0, settled);
      for (let i = settled; i < final.length; i += 1) {
        const ch = final[i];
        out +=
          ch === ' ' || ch === '.' || ch === '·'
            ? ch
            : GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
      }
      el.textContent = out;
    },
    onComplete: () => {
      el.textContent = final;
    },
  });
}

/**
 * All motion for the landing page. Every element is visible without it;
 * the effects only run when the visitor allows motion.
 */
export function useLobbyMotion(root: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) return;

    // Smooth, weighted scrolling driven by the GSAP ticker.
    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (t: number) => lenis.raf(t * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // The first screen arrives with CSS (landing.css). The rest is set up in small steps, one per
    // task, so that a slow phone can answer taps in between.
    const steps: (() => void)[] = [
      () => {
        // Board sinks back slightly as you scroll past it.
        gsap.to('.lb-hero .lb-frame', {
          rotateX: 14,
          y: 80,
          scale: 0.94,
          ease: 'none',
          scrollTrigger: { trigger: '.lb-hero', start: 'top top', end: 'bottom top', scrub: true },
        });
        gsap.to('.lb-side', {
          yPercent: -12,
          ease: 'none',
          scrollTrigger: { trigger: '.lb-hero', start: 'top top', end: 'bottom top', scrub: true },
        });
      },
      () => {
        // 2. Section headings press in letter by letter when reached.
        gsap.utils.toArray<HTMLElement>('.lb-sec .lb-h2, .lb-steps-head .lb-h2').forEach((h) => {
          gsap.from(h.querySelectorAll('.lb-l'), {
            y: -30,
            opacity: 0,
            rotate: () => gsap.utils.random(-12, 12),
            filter: 'blur(4px)',
            duration: 0.7,
            ease: 'expo.out',
            stagger: 0.02,
            scrollTrigger: { trigger: h, start: 'top 85%' },
          });
        });
        gsap.utils.toArray<HTMLElement>('.lb-lede').forEach((p) => {
          gsap.from(p, {
            opacity: 0,
            y: 18,
            duration: 0.9,
            ease: 'expo.out',
            scrollTrigger: { trigger: p, start: 'top 88%' },
          });
        });
      },
      () => {
        // 3. Every board on the page flips its rows like a split-flap sign.
        gsap.utils.toArray<HTMLElement>('[data-board]').forEach((board) => {
          const flaps = board.querySelectorAll<HTMLElement>('[data-flap]');
          ScrollTrigger.create({
            trigger: board,
            start: 'top 80%',
            once: true,
            onEnter: () => flaps.forEach((f, i) => gsap.delayedCall(i * 0.07, () => scramble(f))),
          });
          gsap.from(board, {
            y: 60,
            rotateX: -10,
            opacity: 0,
            duration: 1.1,
            ease: 'expo.out',
            transformPerspective: 1200,
            scrollTrigger: { trigger: board, start: 'top 90%' },
          });
        });
      },
      () => {
        // 4. The moving strip: drifts on its own, speeds up with scroll velocity.
        const track = el.querySelector<HTMLElement>('.lb-strip-track');
        if (track) {
          const loop = gsap.to(track, { xPercent: -50, duration: 28, ease: 'none', repeat: -1 });
          ScrollTrigger.create({
            trigger: '.lb-strip',
            onUpdate: (self) => {
              const v = gsap.utils.clamp(-6, 6, self.getVelocity() / 300);
              gsap.to(loop, { timeScale: 1 + Math.abs(v), duration: 0.3, overwrite: true });
              gsap.to(loop, { timeScale: 1, duration: 1.2, delay: 0.3 });
            },
          });
        }
      },
      () => {
        // 5. Features rise in turn; the phone turns toward the visitor.
        gsap.from('.lb-feat', {
          y: 40,
          opacity: 0,
          duration: 0.9,
          ease: 'expo.out',
          stagger: 0.1,
          scrollTrigger: { trigger: '.lb-feats', start: 'top 80%' },
        });
        gsap.fromTo(
          '.lb-phone',
          { rotateY: -32, rotateX: 12, rotateZ: -6, y: 120 },
          {
            rotateY: 14,
            rotateX: -4,
            rotateZ: 3,
            y: -40,
            ease: 'none',
            scrollTrigger: {
              trigger: '.lb-meet',
              start: 'top bottom',
              end: 'bottom top',
              scrub: 1,
            },
          },
        );
        gsap.to('.lb-phone-scroll > *', {
          yPercent: -28,
          ease: 'none',
          scrollTrigger: { trigger: '.lb-meet', start: 'top 60%', end: 'bottom 20%', scrub: 1 },
        });
      },
      () => {
        // 6. "How it works": pinned, the boards slide sideways (desktop only).
        const mm = gsap.matchMedia();
        mm.add('(min-width: 721px)', () => {
          const boards = el.querySelector<HTMLElement>('.lb-steps-track');
          if (!boards) return;
          const distance = () => boards.scrollWidth - window.innerWidth + 48;
          gsap.to(boards, {
            x: () => -distance(),
            ease: 'none',
            scrollTrigger: {
              trigger: '.lb-steps',
              start: 'top 80px',
              end: () => `+=${distance()}`,
              pin: true,
              scrub: 1,
              invalidateOnRefresh: true,
            },
          });
        });
        gsap.utils.toArray<HTMLElement>('.lb-step-n').forEach((n) => {
          gsap.from(n, {
            scale: 2.2,
            opacity: 0,
            rotate: -20,
            duration: 1,
            ease: 'expo.out',
            scrollTrigger: { trigger: n, start: 'top 85%', containerAnimation: undefined },
          });
        });
      },
      () => {
        // 7. Brass plaques fan in, then follow the pointer magnetically.
        gsap.from('.lb-plaque', {
          y: 80,
          rotate: (i: number) => (i % 2 ? 6 : -6),
          opacity: 0,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.09,
          scrollTrigger: { trigger: '.lb-plaques', start: 'top 85%' },
        });
      },
    ];
    const ctx = gsap.context(() => {}, el);
    let timer = 0;
    const next = () => {
      const step = steps.shift();
      if (!step) return ScrollTrigger.refresh();
      ctx.add(step);
      timer = window.setTimeout(next);
    };
    next();

    // Pointer effects: board tilt and moving brass sheen; magnetic buttons.
    const frame = el.querySelector<HTMLElement>('.lb-hero .lb-frame');
    const tiltX = frame
      ? gsap.quickTo(frame, 'rotationY', { duration: 0.8, ease: 'power3.out' })
      : null;
    const tiltY = frame
      ? gsap.quickTo(frame, 'rotationX', { duration: 0.8, ease: 'power3.out' })
      : null;
    const onMove = (e: PointerEvent) => {
      if (!frame || !tiltX || !tiltY || window.scrollY > window.innerHeight * 0.6) return;
      const r = frame.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      tiltX((px - 0.5) * 7);
      tiltY((0.5 - py) * 5);
      frame.style.setProperty('--sx', `${px * 100}%`);
      frame.style.setProperty('--sy', `${py * 100}%`);
    };
    const fine = window.matchMedia('(pointer: fine)').matches;
    if (fine) window.addEventListener('pointermove', onMove);

    const magnets = fine ? Array.from(el.querySelectorAll<HTMLElement>('[data-magnet]')) : [];
    const cleanups = magnets.map((m) => {
      const mx = gsap.quickTo(m, 'x', { duration: 0.5, ease: 'power3.out' });
      const my = gsap.quickTo(m, 'y', { duration: 0.5, ease: 'power3.out' });
      const strength = Number(m.dataset.magnet || 0.25);
      const move = (e: PointerEvent) => {
        const r = m.getBoundingClientRect();
        mx((e.clientX - (r.left + r.width / 2)) * strength);
        my((e.clientY - (r.top + r.height / 2)) * strength);
      };
      const leave = () => {
        mx(0);
        my(0);
      };
      m.addEventListener('pointermove', move);
      m.addEventListener('pointerleave', leave);
      return () => {
        m.removeEventListener('pointermove', move);
        m.removeEventListener('pointerleave', leave);
      };
    });

    // Fonts change line widths; measure again once they are in.
    document.fonts?.ready.then(() => ScrollTrigger.refresh());

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointermove', onMove);
      cleanups.forEach((c) => c());
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, [root]);
}
