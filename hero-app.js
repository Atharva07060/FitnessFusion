const h = React.createElement;

function TransformationHero() {
  const heroRef = React.useRef(null);
  const videoRef = React.useRef(null);
  const frameRef = React.useRef(0);
  const timeRef = React.useRef(0);
  const targetRef = React.useRef(0);
  const [duration, setDuration] = React.useState(0);
  const [progress, setProgress] = React.useState(0);
  const [reducedMotion, setReducedMotion] = React.useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  React.useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(preference.matches);
    preference.addEventListener?.('change', updatePreference);
    return () => preference.removeEventListener?.('change', updatePreference);
  }, []);

  React.useEffect(() => {
    const hero = heroRef.current;
    const video = videoRef.current;
    if (!hero || !video || !duration || reducedMotion) return undefined;

    const updateTarget = () => {
      const scrollRange = hero.offsetHeight - window.innerHeight;
      const amount = scrollRange > 0
        ? Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / scrollRange))
        : 0;
      targetRef.current = amount * duration;
      setProgress(amount);
      if (!frameRef.current) frameRef.current = requestAnimationFrame(scrub);
    };

    function scrub() {
      timeRef.current += (targetRef.current - timeRef.current) * 0.2;
      if (Math.abs(targetRef.current - timeRef.current) < 0.025) {
        timeRef.current = targetRef.current;
      }
      if (video.readyState >= 2 && Math.abs(video.currentTime - timeRef.current) > 0.035) {
        try { video.currentTime = timeRef.current; } catch (_error) { /* wait for the next frame */ }
      }
      if (Math.abs(targetRef.current - timeRef.current) > 0.025) {
        frameRef.current = requestAnimationFrame(scrub);
      } else {
        frameRef.current = 0;
      }
    }

    window.addEventListener('scroll', updateTarget, { passive: true });
    window.addEventListener('resize', updateTarget, { passive: true });
    updateTarget();
    return () => {
      window.removeEventListener('scroll', updateTarget);
      window.removeEventListener('resize', updateTarget);
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [duration, reducedMotion]);

  const phase = progress < 0.28 ? 'THE FIRST STEP'
    : progress < 0.72 ? 'BUILT ONE REP AT A TIME'
      : 'WALK OUT STRONGER';
  const scrollable = duration > 0 && !reducedMotion;

  return h('main', {
    id: 'home',
    ref: heroRef,
    className: `hero-scrollspace${scrollable ? ' is-scrubbable' : ''}`,
    style: { '--journey-progress': progress }
  },
    h('section', { className: `hero-stage${duration ? ' is-ready' : ''}`, 'aria-labelledby': 'hero-title' },
      h('div', { className: 'gym-backdrop', 'aria-hidden': 'true' }),
      h('video', {
        ref: videoRef,
        className: 'journey-video',
        muted: true,
        playsInline: true,
        preload: 'auto',
        poster: 'https://images.unsplash.com/photo-1534438327276-14e5300c3a48?auto=format&fit=crop&w=2000&q=85',
        'aria-hidden': 'true',
        onLoadedMetadata: (event) => {
          const length = event.currentTarget.duration;
          if (Number.isFinite(length) && length > 0) {
            event.currentTarget.dataset.ready = 'true';
            setDuration(length);
          }
        },
        onError: () => setDuration(0)
      }, h('source', { src: 'assets/hero-transformation.mp4', type: 'video/mp4' })),
      h('div', { className: 'cinema-shade', 'aria-hidden': 'true' }),
      h('div', { className: 'grain', 'aria-hidden': 'true' }),
      h('header', { className: 'hero-nav' },
        h('a', { className: 'wordmark', href: '#home', 'aria-label': 'AS Fitness Fusion home' },
          h('span', { className: 'wordmark-icon', 'aria-hidden': 'true' }, 'A'),
          h('span', null, 'AS FITNESS', h('b', null, 'FUSION'))
        ),
        h('nav', { 'aria-label': 'Main navigation' },
          h('a', { href: '#home', 'aria-current': 'page' }, 'HOME'),
          h('a', { href: '#story' }, 'ABOUT'),
          h('a', { href: 'https://wa.me/?text=Hi%20AS%20Fitness%20Fusion%2C%20I%27d%20like%20to%20know%20more.', target: '_blank', rel: 'noreferrer' }, 'CONTACT')
        )
      ),
      h('div', { className: 'door-marker door-marker--entrance', 'aria-hidden': 'true' },
        h('span', { className: 'door-outline' }), h('span', null, '01 / ENTRANCE')
      ),
      h('div', { className: 'door-marker door-marker--exit', 'aria-hidden': 'true' },
        h('span', { className: 'door-outline' }), h('span', null, '02 / EXIT')
      ),
      h('div', { className: 'hero-copy', style: { opacity: Math.max(0, 1 - Math.max(0, progress - 0.03) * 3.2) } },
        h('p', { className: 'eyebrow' }, h('span', { className: 'eyebrow-line' }), 'THE JOURNEY IS YOURS'),
        h('h1', { id: 'hero-title' }, 'TRANSFORM', h('br'), h('span', null, 'YOUR BODY.')),
        h('p', { className: 'hero-subtitle' }, 'Build Strength. Transform Your Life.'),
        h('div', { className: 'hero-action-row' },
          h('span', { className: 'action-rule', 'aria-hidden': 'true' }),
          h('span', null, 'SCROLL TO BEGIN')
        )
      ),
      h('div', { id: 'story', className: 'journey-caption', 'aria-live': 'polite' },
        h('span', { className: 'caption-kicker' }, 'THE TRANSFORMATION'),
        h('strong', null, phase)
      ),
      h('div', { className: 'hero-side-note', 'aria-hidden': 'true' },
        h('span', null, 'STRENGTH'), h('i'), h('span', null, 'DISCIPLINE'), h('i'), h('span', null, 'YOU')
      ),
      h('div', { className: 'sound-note', 'aria-hidden': 'true' },
        h('span', { className: 'sound-dot' }), 'SCROLL TO EXPERIENCE'
      ),
      h('div', { className: 'scroll-progress', 'aria-hidden': 'true' },
        h('span', null, '01'), h('i'), h('span', null, '03')
      )
    )
  );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(h(TransformationHero));
