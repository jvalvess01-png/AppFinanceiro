/* ==========================================================================
   SPLASH SCREEN VITTAHUB — GSAP 3 (FADE + RACK FOCUS 3D + MORPHING)
   ========================================================================== */
(function () {
  const _appReadyState = { ready: false, mode: 'unknown' };
  const _readyListeners = [];

  window.notificarSplashAppPronto = function notificarSplashAppPronto(mode = 'home') {
    if (_appReadyState.ready) return;
    _appReadyState.ready = true;
    _appReadyState.mode = mode;
    while (_readyListeners.length > 0) {
      const fn = _readyListeners.shift();
      try { fn(mode); } catch {}
    }
  };

  function aguardarAppPronto(callback, timeoutMs = 4500) {
    if (_appReadyState.ready) {
      callback(_appReadyState.mode);
      return;
    }
    let resolvido = false;
    const disparar = (mode) => {
      if (resolvido) return;
      resolvido = true;
      clearTimeout(timer);
      callback(mode);
    };
    const timer = setTimeout(() => disparar(_appReadyState.mode || 'timeout'), timeoutMs);
    _readyListeners.push(disparar);
  }

  function definirThemeColorSplash(cor) {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', cor);
  }

  function initVittaHubSplash(options = {}) {
    const splash = document.getElementById('vh-splash');
    if (!splash) return;

    document.body.classList.add('vh-splash-lock', 'vh-splash-active');
    definirThemeColorSplash('#041842');

    const CONFIG = {
      speed: 0.78, // Ritmo calibrado para ~5s totais igual ao vídeo referência
      acceleratedSpeed: 2.2, // Toque na tela acelera suavemente
      heroCardSelector: options.heroCardSelector || '.bento-hero',
      heroContentSelector: options.heroContentSelector || '.bento-hero-content',
      staggerCardsSelector: options.staggerCardsSelector || '#inicio-bento-root .bento-card'
    };

    let finished = false;
    let statusRestaurado = false;
    let ambientCtx = null;
    let currentSpeed = CONFIG.speed;
    let acelerado = false;
    let activeTimeline = null;

    const restaurarBarraStatus = () => {
      if (statusRestaurado) return;
      statusRestaurado = true;
      document.body.classList.remove('vh-splash-active');
      if (typeof window.atualizarCorBarraStatus === 'function') {
        window.atualizarCorBarraStatus();
      }
    };

    const finishSplash = () => {
      if (finished) return;
      finished = true;
      restaurarBarraStatus();
      document.body.classList.remove('vh-splash-lock');
      if (ambientCtx) {
        try { ambientCtx.revert(); } catch {}
        ambientCtx = null;
      }
      if (splash.isConnected) {
        splash.classList.add('is-done');
        splash.remove();
      }
      window.dispatchEvent(new CustomEvent('vittahub:splash-complete'));
    };

    // Fail-safe caso o GSAP não carregue
    if (typeof gsap === 'undefined') {
      aguardarAppPronto(() => setTimeout(finishSplash, 600), 1500);
      return;
    }

    // Toque na tela acelera suavemente a timeline
    const acelerarSplash = () => {
      if (acelerado || finished) return;
      acelerado = true;
      currentSpeed = CONFIG.acceleratedSpeed;
      if (typeof haptic === 'function') haptic(6);
      if (activeTimeline) {
        gsap.to(activeTimeline, { timeScale: currentSpeed, duration: 0.25, ease: 'power2.out' });
      }
    };
    splash.addEventListener('pointerdown', acelerarSplash, { passive: true });

    const mm = gsap.matchMedia();

    // Acessibilidade: movimento reduzido
    mm.add('(prefers-reduced-motion: reduce)', () => {
      aguardarAppPronto(() => {
        const tl = gsap.timeline({ onComplete: finishSplash });
        tl.call(restaurarBarraStatus)
          .to(splash, { autoAlpha: 0, duration: 0.45, delay: 0.2, ease: 'power2.out' });
      }, 1500);
    });

    // Experiência completa Apple/iOS fiel à referência
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      ambientCtx = gsap.context(() => {
        const logo = splash.querySelector('.vh-splash__logo');
        const track = splash.querySelector('.vh-logo-track');
        const arc = splash.querySelector('.vh-logo-arc');
        const shoulders = splash.querySelector('.vh-logo-shoulders');
        const head = splash.querySelector('.vh-logo-head');
        const wordmark = splash.querySelector('.vh-splash__wordmark');
        const tagline = splash.querySelector('.vh-splash__tagline');

        if (!logo || !track || !arc || !shoulders || !head) {
          finishSplash();
          return;
        }

        const arcCircumference = 2 * Math.PI * 46;
        const arcVisibleLength = arcCircumference * 0.27;
        const shouldersLength = shoulders.getTotalLength();
        const headCircumference = 2 * Math.PI * 13.5;

        // Estado inicial (autoAlpha: 0 nos traços evita o ponto branco antes do desenho)
        gsap.set(logo, {
          scale: 1,
          y: 0,
          filter: 'drop-shadow(0 0 8px rgba(255, 255, 255, 0.16))'
        });
        gsap.set(track, {
          scale: 0.88,
          autoAlpha: 0,
          transformOrigin: '60px 60px'
        });
        gsap.set(head, {
          autoAlpha: 0,
          strokeDasharray: headCircumference,
          strokeDashoffset: headCircumference
        });
        gsap.set(shoulders, {
          autoAlpha: 0,
          strokeDasharray: shouldersLength,
          strokeDashoffset: shouldersLength
        });
        gsap.set(arc, {
          autoAlpha: 0,
          strokeDasharray: `${arcVisibleLength} ${arcCircumference}`,
          strokeDashoffset: arcVisibleLength,
          rotation: -145,
          transformOrigin: '60px 60px'
        });
        gsap.set(wordmark, { y: 24, autoAlpha: 0, scale: 0.96, filter: 'blur(12px)' });
        gsap.set(tagline, { y: 16, autoAlpha: 0, scale: 0.96, filter: 'blur(8px)' });

        // Movimento orgânico contínuo do Mesh Gradient
        gsap.to('.vh-splash__orb--1', {
          xPercent: 12, yPercent: 10, scale: 1.12,
          duration: 5.5, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });
        gsap.to('.vh-splash__orb--2', {
          xPercent: -10, yPercent: -8, scale: 1.14,
          duration: 6.2, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });
        gsap.to('.vh-splash__orb--3', {
          xPercent: -8, yPercent: 10, scale: 0.94,
          duration: 4.8, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });

        // FASE 1: Entrada com fade + desenho individual + tipografia + Rack Focus 3D
        const tlIntro = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            aguardarAppPronto((mode) => executarSaidaSplash(mode), 4000);
          }
        });

        activeTimeline = tlIntro;
        tlIntro.timeScale(currentSpeed);

        // ATO 1: Fade suave do anel e animação individual de cada elemento do ícone
        tlIntro
          .to(track, {
            scale: 1, autoAlpha: 1, duration: 0.55, ease: 'power2.out'
          })
          .to(head, { autoAlpha: 1, duration: 0.14, ease: 'none' }, '-=0.32')
          .to(head, { strokeDashoffset: 0, duration: 0.48, ease: 'power2.inOut' }, '<')
          .to(shoulders, { autoAlpha: 1, duration: 0.14, ease: 'none' }, '-=0.3')
          .to(shoulders, { strokeDashoffset: 0, duration: 0.48, ease: 'power2.inOut' }, '<')
          .to(arc, { autoAlpha: 1, duration: 0.16, ease: 'none' }, '-=0.42')
          .to(arc, { strokeDashoffset: 0, rotation: -90, duration: 0.78, ease: 'power3.inOut' }, '<')

          // ATO 2: Texto sobe de baixo para cima saindo de leve desfoque até ficar nítido ao fim do ícone
          .to(wordmark, {
            y: 0, autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.62, ease: 'power3.out'
          }, '-=0.46')
          .to(tagline, {
            y: 0, autoAlpha: 1, scale: 1, filter: 'blur(0px)', duration: 0.52, ease: 'power2.out'
          }, '-=0.42')

          // Breve pausa com tudo nítido
          .to({}, { duration: 0.22 })

          // RACK FOCUS (Profundidade de campo): ícone amplia + glow intensifica; textos desfocam e recuam
          .to(logo, {
            scale: 1.18,
            y: -4,
            filter: 'drop-shadow(0 0 22px rgba(147, 197, 253, 0.72))',
            duration: 0.48,
            ease: 'power2.inOut'
          })
          .to([wordmark, tagline], {
            filter: 'blur(9px)',
            opacity: 0.42,
            scale: 0.92,
            y: 8,
            duration: 0.48,
            ease: 'power2.inOut'
          }, '<')

          // Breve sustentação no pico do foco
          .to({}, { duration: 0.18 })

          // Retorno suave: ícone volta à posição inicial e textos recuperam nitidez total
          .to(logo, {
            scale: 1,
            y: 0,
            filter: 'drop-shadow(0 0 8px rgba(255, 255, 255, 0.16))',
            duration: 0.48,
            ease: 'power2.inOut'
          })
          .to([wordmark, tagline], {
            filter: 'blur(0px)',
            opacity: 1,
            scale: 1,
            y: 0,
            duration: 0.48,
            ease: 'power2.out'
          }, '<')

          // Breve pausa de leitura antes da saída
          .to({}, { duration: 0.28 });
      }, splash);

      // FASE 2: Saída da marca para cima com desfoque + Morphing para o Hero Card
      function executarSaidaSplash(mode) {
        if (finished || !splash.isConnected) return;

        const heroTarget = mode === 'home' && CONFIG.heroCardSelector
          ? document.querySelector(CONFIG.heroCardSelector)
          : null;
        const rect = heroTarget ? heroTarget.getBoundingClientRect() : null;
        const podeFazerMorph = Boolean(rect && rect.width > 40 && rect.height > 40);

        const heroContent = podeFazerMorph && CONFIG.heroContentSelector
          ? heroTarget.querySelector(CONFIG.heroContentSelector)
          : null;
        const cards = podeFazerMorph && CONFIG.staggerCardsSelector
          ? gsap.utils.toArray(CONFIG.staggerCardsSelector)
          : [];

        if (heroContent) gsap.set(heroContent, { y: 12, autoAlpha: 0 });
        if (cards.length > 0) gsap.set(cards, { y: 18, autoAlpha: 0 });

        const tlExit = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            if (heroContent) gsap.set(heroContent, { clearProps: 'transform,opacity,visibility' });
            if (cards.length > 0) gsap.set(cards, { clearProps: 'transform,opacity,visibility' });
            finishSplash();
          }
        });

        activeTimeline = tlExit;
        tlExit.timeScale(currentSpeed);

        // ATO 3: Ícone e textos sobem suavemente com leve desfoque até desaparecer
        tlExit.to(splash.querySelector('.vh-splash__brand'), {
          y: -28,
          scale: 0.95,
          autoAlpha: 0,
          filter: 'blur(8px)',
          duration: 0.42,
          ease: 'power2.in'
        });

        // ATO 4: Fundo azul se contrai suavemente no formato do Hero Card
        if (podeFazerMorph) {
          const topInset = Math.max(0, Math.round(rect.top));
          const rightInset = Math.max(0, Math.round(window.innerWidth - rect.right));
          const bottomInset = Math.max(0, Math.round(window.innerHeight - rect.bottom));
          const leftInset = Math.max(0, Math.round(rect.left));
          const radius = getComputedStyle(heroTarget).borderRadius || '24px';

          gsap.set(splash, { clipPath: 'inset(0px 0px 0px 0px round 0px)' });

          tlExit
            .call(restaurarBarraStatus, null, '-=0.14')
            .to(splash, {
              clipPath: `inset(${topInset}px ${rightInset}px ${bottomInset}px ${leftInset}px round ${radius})`,
              duration: 0.72,
              ease: 'power3.inOut'
            }, '<')
            .to(splash, {
              autoAlpha: 0,
              duration: 0.3,
              ease: 'power2.out'
            }, '-=0.18');

          if (heroContent) {
            tlExit.to(heroContent, {
              y: 0,
              autoAlpha: 1,
              duration: 0.4,
              ease: 'power3.out'
            }, '-=0.28');
          }

          if (cards.length > 0) {
            tlExit.to(cards, {
              y: 0,
              autoAlpha: 1,
              duration: 0.45,
              stagger: 0.06,
              ease: 'power3.out'
            }, '-=0.34');
          }
        } else {
          tlExit
            .call(restaurarBarraStatus, null, '-=0.14')
            .to(splash, {
              scale: 1.06, autoAlpha: 0, duration: 0.5, ease: 'power3.inOut'
            }, '<');
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initVittaHubSplash({
      heroCardSelector: '.bento-hero',
      heroContentSelector: '.bento-hero-inner',
      staggerCardsSelector: '.bento-greeting-block, .bento-section-divider, #inicio-bento-root .bento-card'
    });
  });
})();
