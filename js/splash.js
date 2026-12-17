/* ==========================================================================
   SPLASH SCREEN VITTAHUB — GSAP 3 (0.68x + RACK FOCUS + MORPHING + STATUSBAR)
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
    definirThemeColorSplash('#062c6e');

    const CONFIG = {
      speed: 0.68, // Ritmo cinematográfico equilibrado (~4.5s–5s no total)
      acceleratedSpeed: 2.2, // Velocidade suave ao tocar na tela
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

    // Fail-safe: se o GSAP não carregar (ex.: sem internet), libera o app sem travar
    if (typeof gsap === 'undefined') {
      aguardarAppPronto(() => setTimeout(finishSplash, 600), 1500);
      return;
    }

    // Toque na tela acelera suavemente a timeline sem cortes secos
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

    // Experiência completa Apple/iOS
    mm.add('(prefers-reduced-motion: no-preference)', () => {
      ambientCtx = gsap.context(() => {
        const arc = splash.querySelector('.vh-logo-arc');
        const shoulders = splash.querySelector('.vh-logo-shoulders');
        const head = splash.querySelector('.vh-logo-head');

        if (!arc || !shoulders || !head) {
          finishSplash();
          return;
        }

        const arcCircumference = 2 * Math.PI * 46;
        const arcVisibleLength = arcCircumference * 0.27;
        const shouldersLength = shoulders.getTotalLength();
        const headCircumference = 2 * Math.PI * 13.5;

        // Estado inicial dos elementos vetoriais e tipografia
        gsap.set(arc, {
          strokeDasharray: `${arcVisibleLength} ${arcCircumference}`,
          strokeDashoffset: arcVisibleLength,
          rotation: -145,
          transformOrigin: '60px 60px'
        });
        gsap.set(head, {
          strokeDasharray: headCircumference,
          strokeDashoffset: headCircumference
        });
        gsap.set(shoulders, {
          strokeDasharray: shouldersLength,
          strokeDashoffset: shouldersLength
        });
        gsap.set('.vh-logo-track', { scale: 0.86, autoAlpha: 0, transformOrigin: '60px 60px' });
        gsap.set('.vh-splash__wordmark', { y: 18, autoAlpha: 0, filter: 'blur(10px)' });
        gsap.set('.vh-splash__tagline', { y: 12, autoAlpha: 0, filter: 'blur(6px)' });

        // Movimento orgânico contínuo do Mesh Gradient
        gsap.to('.vh-splash__orb--1', {
          xPercent: 14, yPercent: 10, scale: 1.12,
          duration: 5.5, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });
        gsap.to('.vh-splash__orb--2', {
          xPercent: -12, yPercent: -10, scale: 1.15,
          duration: 6.2, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });
        gsap.to('.vh-splash__orb--3', {
          xPercent: -8, yPercent: 12, scale: 0.92,
          duration: 4.8, repeat: -1, yoyo: true, ease: 'sine.inOut'
        });

        // FASE 1: Atos 1 e 2 (desenho do símbolo + rack focus intermediário)
        const tlIntro = gsap.timeline({
          defaults: { ease: 'power3.out' },
          onComplete: () => {
            aguardarAppPronto((mode) => executarSaidaSplash(mode), 4000);
          }
        });

        activeTimeline = tlIntro;
        tlIntro.timeScale(currentSpeed);

        // ATO 1: Desenho orgânico do símbolo
        tlIntro
          .to('.vh-logo-track', {
            scale: 1, autoAlpha: 1, duration: 0.6, ease: 'power2.out'
          })
          .to(head, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, '-=0.38')
          .to(shoulders, { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, '-=0.32')
          .to(arc, { strokeDashoffset: 0, rotation: -90, duration: 0.82, ease: 'power3.inOut' }, '-=0.5')
          .to('.vh-splash__logo', { scale: 1.045, duration: 0.2, ease: 'power2.out' }, '-=0.12')
          .to('.vh-splash__logo', { scale: 1, duration: 0.3, ease: 'power2.inOut' })

          // ATO 2: Rack Focus na tipografia + desfoque intermediário
          .to('.vh-splash__wordmark', {
            y: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.58, ease: 'power3.out'
          }, '-=0.42')
          .to('.vh-splash__tagline', {
            y: 0, autoAlpha: 1, filter: 'blur(0px)', duration: 0.48, ease: 'power2.out'
          }, '-=0.35')

          // Pulso intermediário de foco (logo ganha destaque leve enquanto texto desfoca e volta nítido)
          .to('.vh-splash__logo', {
            scale: 1.055, duration: 0.24, ease: 'power2.out'
          }, '+=0.06')
          .to(['.vh-splash__wordmark', '.vh-splash__tagline'], {
            filter: 'blur(5px)', opacity: 0.55, scale: 0.985, duration: 0.24, ease: 'power2.inOut'
          }, '<')
          .to('.vh-splash__logo', {
            scale: 1, duration: 0.28, ease: 'power2.inOut'
          })
          .to(['.vh-splash__wordmark', '.vh-splash__tagline'], {
            filter: 'blur(0px)', opacity: 1, scale: 1, duration: 0.3, ease: 'power2.out'
          }, '<')

          // Pausa breve de leitura antes de sair
          .to({}, { duration: 0.16 });
      }, splash);

      // FASE 2: Atos 3 e 4 (saída da marca + Shared-Element Morphing)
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

        if (heroContent) {
          gsap.set(heroContent, { y: 12, autoAlpha: 0 });
        }
        if (cards.length > 0) {
          gsap.set(cards, { y: 18, autoAlpha: 0 });
        }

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

        // ATO 3: Saída da marca central
        tlExit.to(splash.querySelector('.vh-splash__brand'), {
          y: -14, scale: 0.94, autoAlpha: 0, filter: 'blur(6px)', duration: 0.34, ease: 'power2.in'
        });

        // ATO 4: Shared-Element Morphing + liberação da cor da barra de status no exato momento da contração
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
              duration: 0.62,
              ease: 'power3.inOut'
            }, '<')
            .to(splash, {
              autoAlpha: 0,
              duration: 0.28,
              ease: 'power2.out'
            }, '-=0.16');

          // Revelação coordenada do texto do Hero Card após o pouso
          if (heroContent) {
            tlExit.to(heroContent, {
              y: 0,
              autoAlpha: 1,
              duration: 0.38,
              ease: 'power3.out'
            }, '-=0.26');
          }

          // Cascata suave nos cards do Bento Grid
          if (cards.length > 0) {
            tlExit.to(cards, {
              y: 0,
              autoAlpha: 1,
              duration: 0.44,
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
      heroContentSelector: '.bento-hero-content',
      staggerCardsSelector: '#inicio-bento-root .bento-card'
    });
  });
})();
