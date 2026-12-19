import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import FocusBorderLines from './components/FocusBorderLines.jsx';
import PacificArchTitle from './components/PacificArchTitle.jsx';
import VerticalPortraitCanvas from './components/VerticalPortraitCanvas.jsx';
import ViewportTwoBorder from './components/ViewportTwoBorder.jsx';
import ChalkIntro from './components/ChalkIntro.jsx';
import WindGustCards from './components/WindGustCards.jsx';
import ViewportThreeStory from './components/ViewportThreeStory.jsx';
import FlipbookPad from './components/FlipbookPad.jsx';
import EarphonesSketchCanvas from './components/EarphonesSketchCanvas.jsx';
import WorkCollageBoard from './components/WorkCollageBoard.jsx';
import CliffOceanCanvas from './components/CliffOceanCanvas.jsx';
import ViewportFiveContact from './components/ViewportFiveContact.jsx';

const MAX_VIEWPORT_INDEX = 4;

export default function App() {
  const [viewIndex, setViewIndex] = useState(0);

  const viewIndexRef = useRef(0);
  const lastTriggerAtRef = useRef(-1000);
  const lastTriggerDirRef = useRef(0);
  const lastWheelEventAtRef = useRef(-1000);
  const lastWheelDeltaRef = useRef(0);
  const touchStartYRef = useRef(null);

  const gustRef = useRef(0);
  const vp1LayerRef = useRef(null);
  const headlineRef = useRef(null);
  const briefRef = useRef(null);
  const vp2StageRef = useRef(null);
  const vp3StageRef = useRef(null);
  const vp4StageRef = useRef(null);
  const vp5StageRef = useRef(null);
  const windCardRefs = useRef([]);

  // Pure refs for zero-React-rerender 60fps live canvas/DOM choreography
  const portraitProgressRef = useRef(0);
  const borderProgressRef = useRef(0);
  const chalkProgressRef = useRef(0);
  const vp3ChalkProgressRef = useRef(0);
  const vp3BorderProgressRef = useRef(0);
  const vp4SketchProgressRef = useRef(0);
  const vp4BorderProgressRef = useRef(0);
  const vp5BorderProgressRef = useRef(0);
  const vp5ChalkProgressRef = useRef(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const speedFactor = reducedMotion ? 0.9 : 1;

    // Reset state cleanly on every fresh mount / Ctrl+Shift+R / StrictMode cycle
    window.scrollTo(0, 0);
    viewIndexRef.current = 0;
    lastTriggerAtRef.current = -1000;
    lastTriggerDirRef.current = 0;
    lastWheelEventAtRef.current = -1000;
    lastWheelDeltaRef.current = 0;
    touchStartYRef.current = null;
    gustRef.current = 0;

    const layers = [
      vp1LayerRef.current,
      vp2StageRef.current,
      vp3StageRef.current,
      vp4StageRef.current,
      vp5StageRef.current,
    ];

    // Enforce strict initial visibility: ONLY Viewport 1 visible
    gsap.set(vp1LayerRef.current, { autoAlpha: 1, pointerEvents: 'auto', filter: 'blur(0px)', scale: 1, y: 0 });
    gsap.set([vp2StageRef.current, vp3StageRef.current, vp4StageRef.current, vp5StageRef.current], {
      autoAlpha: 0,
      pointerEvents: 'none',
      filter: 'blur(0px)',
      scale: 1,
      y: 0,
    });

    let entranceCancelled = false;
    let entrancePlayed = false;
    let entranceTweens = [];
    const playEntranceZoom = () => {
      if (entranceCancelled || entrancePlayed || viewIndexRef.current !== 0 || !headlineRef.current || !briefRef.current) return;
      entrancePlayed = true;
      entranceTweens.forEach((t) => t.kill());
      entranceTweens = [
        gsap.fromTo(
          headlineRef.current,
          { scale: 0.45, opacity: 0, y: 0, rotation: 0, force3D: true },
          { scale: 1, opacity: 1, y: 0, rotation: 0, duration: 1.35, ease: 'power3.out', force3D: true }
        ),
        gsap.fromTo(
          briefRef.current,
          { y: 20, opacity: 0, rotation: 0, force3D: true },
          { y: 0, opacity: 1, rotation: 0, duration: 1.05, delay: 0.25, ease: 'power2.out', force3D: true }
        ),
      ];
    };

    gsap.set(headlineRef.current, { scale: 0.45, opacity: 0, y: 0, rotation: 0, force3D: true });
    gsap.set(briefRef.current, { y: 20, opacity: 0, rotation: 0, force3D: true });

    // Never block VP1 indefinitely if external fonts stall on hard refresh (Ctrl+Shift+R)
    const fallbackTimer = window.setTimeout(playEntranceZoom, 220);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        window.clearTimeout(fallbackTimer);
        playEntranceZoom();
      });
    } else {
      window.clearTimeout(fallbackTimer);
      playEntranceZoom();
    }

    const gustProxy = { value: 0 };
    const vp2LiveProxy = { value: 0 };
    const vp3ChalkProxy = { value: 0 };
    const vp3BorderProxy = { value: 0 };
    const vp4LiveProxy = { value: 0 };
    const vp5LiveProxy = { value: 0 };

    let activeTransTl = null;
    let activeRevealTl = null;

    const hideAllExcept = (...keepIndices) => {
      layers.forEach((el, idx) => {
        if (!el || keepIndices.includes(idx)) return;
        gsap.set(el, { autoAlpha: 0, pointerEvents: 'none', clearProps: 'filter', scale: 1, y: 0 });
      });
    };

    const runWindGustSweep = (tl) => {
      windCardRefs.current.forEach((cardEl, idx) => {
        if (!cardEl) return;
        gsap.killTweensOf(cardEl);
        tl.fromTo(
          cardEl,
          { y: '115vh', opacity: 0, scaleY: 0.85 },
          { y: '-125vh', opacity: 1, scaleY: 1.15, duration: 0.68, ease: 'power2.inOut' },
          idx * 0.035
        );
      });
    };

    const startRevealForViewport = (idx, startDelay = 0.42) => {
      if (activeRevealTl) {
        activeRevealTl.kill();
        activeRevealTl = null;
      }

      if (idx === 1) {
        if (vp2LiveProxy.value >= 0.99) {
          portraitProgressRef.current = 1;
          borderProgressRef.current = 1;
          chalkProgressRef.current = 1;
          return;
        }
        const remaining = Math.max(0.4, 2.8 * (1 - vp2LiveProxy.value) * (1 / speedFactor));
        activeRevealTl = gsap.timeline();
        activeRevealTl.to(
          vp2LiveProxy,
          {
            value: 1,
            duration: remaining,
            ease: 'none',
            onUpdate: () => {
              portraitProgressRef.current = vp2LiveProxy.value;
              borderProgressRef.current = vp2LiveProxy.value;
              chalkProgressRef.current = vp2LiveProxy.value;
            },
          },
          startDelay
        );
      } else if (idx === 2) {
        if (vp3ChalkProxy.value >= 0.99 && vp3BorderProxy.value >= 0.99) {
          vp3ChalkProgressRef.current = 1;
          vp3BorderProgressRef.current = 1;
          return;
        }
        activeRevealTl = gsap.timeline();
        activeRevealTl.to(
          vp3BorderProxy,
          {
            value: 1,
            duration: Math.max(0.3, 1.85 * (1 - vp3BorderProxy.value)),
            ease: 'power2.inOut',
            onUpdate: () => { vp3BorderProgressRef.current = vp3BorderProxy.value; },
          },
          startDelay
        );
        activeRevealTl.to(
          vp3ChalkProxy,
          {
            value: 1,
            duration: Math.max(0.4, 3.4 * (1 - vp3ChalkProxy.value)),
            ease: 'none',
            onUpdate: () => { vp3ChalkProgressRef.current = vp3ChalkProxy.value; },
          },
          startDelay
        );
      } else if (idx === 3) {
        if (vp4LiveProxy.value >= 0.99) {
          vp4BorderProgressRef.current = 1;
          vp4SketchProgressRef.current = 1;
          return;
        }
        activeRevealTl = gsap.timeline();
        activeRevealTl.to(
          vp4LiveProxy,
          {
            value: 1,
            duration: Math.max(0.4, 2.35 * (1 - vp4LiveProxy.value)),
            ease: 'power1.inOut',
            onUpdate: () => {
              vp4BorderProgressRef.current = vp4LiveProxy.value;
              vp4SketchProgressRef.current = vp4LiveProxy.value;
            },
          },
          startDelay
        );
      } else if (idx === 4) {
        if (vp5LiveProxy.value >= 0.99) {
          vp5BorderProgressRef.current = 1;
          vp5ChalkProgressRef.current = 1;
          return;
        }
        activeRevealTl = gsap.timeline();
        activeRevealTl.to(
          vp5LiveProxy,
          {
            value: 1,
            duration: Math.max(0.4, 2.45 * (1 - vp5LiveProxy.value)),
            ease: 'power1.inOut',
            onUpdate: () => {
              vp5BorderProgressRef.current = vp5LiveProxy.value;
              vp5ChalkProgressRef.current = vp5LiveProxy.value;
            },
          },
          startDelay
        );
      }
    };

    const goTo = (nextIdx) => {
      if (nextIdx === viewIndexRef.current || nextIdx < 0 || nextIdx > MAX_VIEWPORT_INDEX) return;
      const prevIdx = viewIndexRef.current;
      viewIndexRef.current = nextIdx;
      setViewIndex(nextIdx);

      if (activeTransTl) {
        activeTransTl.kill();
        activeTransTl = null;
      }
      if (activeRevealTl) {
        activeRevealTl.kill();
        activeRevealTl = null;
      }

      // Immediately isolate non-participating layers so rapid multi-scrolls never leak old frames
      hideAllExcept(prevIdx, nextIdx);

      // Forward transitions (VP_n -> VP_{n+1}): wind-gust deck sweep + decoupled non-blocking reveal
      if (nextIdx > prevIdx) {
        if (prevIdx === 0) {
          entranceCancelled = true;
          entranceTweens.forEach((t) => t.kill());
          entranceTweens = [];

          gustProxy.value = 0;
          gustRef.current = 0;
        }

        if (nextIdx === 1) {
          vp2LiveProxy.value = 0;
          portraitProgressRef.current = 0;
          borderProgressRef.current = 0;
          chalkProgressRef.current = 0;
        } else if (nextIdx === 2) {
          vp3ChalkProxy.value = 0;
          vp3BorderProxy.value = 0;
          vp3ChalkProgressRef.current = 0;
          vp3BorderProgressRef.current = 0;
        } else if (nextIdx === 3) {
          vp4LiveProxy.value = 0;
          vp4SketchProgressRef.current = 0;
          vp4BorderProgressRef.current = 0;
        } else if (nextIdx === 4) {
          vp5LiveProxy.value = 0;
          vp5BorderProgressRef.current = 0;
          vp5ChalkProgressRef.current = 0;
        }

        const prevEl = layers[prevIdx];
        const nextEl = layers[nextIdx];

        activeTransTl = gsap.timeline({
          onComplete: () => {
            hideAllExcept(nextIdx);
          },
        });

        runWindGustSweep(activeTransTl);

        if (prevIdx === 0) {
          activeTransTl.to(
            gustProxy,
            { value: 1, duration: 0.65, ease: 'power3.inOut', onUpdate: () => { gustRef.current = gustProxy.value; } },
            0
          );
          activeTransTl.to(
            briefRef.current,
            { y: '-75vh', rotation: -2.5, opacity: 0, duration: 0.5, ease: 'power3.in' },
            0.02
          );
          activeTransTl.to(
            headlineRef.current,
            { y: '-82vh', rotation: 2, scale: 1.08, opacity: 0, duration: 0.55, ease: 'power3.in' },
            0.06
          );
          activeTransTl.set(prevEl, { autoAlpha: 0, pointerEvents: 'none' }, 0.65);

          gsap.set(nextEl, { autoAlpha: 0, pointerEvents: 'none', clearProps: 'filter', scale: 1, y: 0 });
          activeTransTl.set(nextEl, { pointerEvents: 'auto', autoAlpha: 1 }, 0.68);
          startRevealForViewport(1, 0.68);
        } else {
          // Pure GPU sweep with zero cross-overlap: outgoing clears completely before incoming rises behind gust
          activeTransTl.to(
            prevEl,
            { y: '-22vh', opacity: 0, duration: 0.34, ease: 'power2.in', force3D: true },
            0.02
          );
          activeTransTl.set(prevEl, { autoAlpha: 0, pointerEvents: 'none' }, 0.37);

          gsap.set(nextEl, { autoAlpha: 0, y: '10vh', pointerEvents: 'none', clearProps: 'filter', force3D: true });
          activeTransTl.to(
            nextEl,
            { autoAlpha: 1, y: 0, pointerEvents: 'auto', duration: 0.42, ease: 'power3.out', force3D: true },
            0.38
          );
          startRevealForViewport(nextIdx, 0.42);
        }
        return;
      }

      // Reverse transitions (VP_n -> VP_{n-1}): fast GPU-friendly Gaussian blur return
      const prevEl = layers[prevIdx];
      const nextEl = layers[nextIdx];

      activeTransTl = gsap.timeline({
        onComplete: () => {
          hideAllExcept(nextIdx);
          gsap.set(nextEl, { clearProps: 'filter' });
          if (nextIdx === 0) {
            gustProxy.value = 0;
            gustRef.current = 0;
            gsap.set(prevEl, { autoAlpha: 0, pointerEvents: 'none' });
            gsap.set(nextEl, { autoAlpha: 1, pointerEvents: 'auto', clearProps: 'filter', scale: 1, y: 0 });
          }
        },
      });

      if (nextIdx === 0) {
        gsap.set(headlineRef.current, { y: 0, rotation: 0, scale: 0.94, opacity: 1, force3D: true });
        gsap.set(briefRef.current, { y: 0, rotation: 0, opacity: 1, force3D: true });
        gsap.set(nextEl, { autoAlpha: 0, y: 0, filter: 'blur(7px)', scale: 1.02, pointerEvents: 'auto', force3D: true });
      } else {
        gsap.set(nextEl, { autoAlpha: 0, y: 0, filter: 'blur(7px)', scale: 1.02, pointerEvents: 'auto', force3D: true });
      }

      activeTransTl.to(
        prevEl,
        { opacity: 0, scale: 0.97, duration: 0.28, ease: 'power2.in', force3D: true },
        0
      );
      activeTransTl.set(prevEl, { autoAlpha: 0, pointerEvents: 'none' }, 0.29);
      if (nextIdx === 0) {
        activeTransTl.to(
          gustProxy,
          { value: 0, duration: 0.38, ease: 'power2.out', onUpdate: () => { gustRef.current = gustProxy.value; } },
          0.05
        );
        activeTransTl.to(
          headlineRef.current,
          { scale: 1, duration: 0.46, ease: 'power3.out', force3D: true },
          0.08
        );
      } else {
        startRevealForViewport(nextIdx, 0.1);
      }

      activeTransTl.to(
        nextEl,
        { autoAlpha: 1, filter: 'blur(0px)', scale: 1, duration: 0.42, ease: 'power3.out', force3D: true },
        0.14
      );
    };

    const triggerStep = (dir) => {
      const target = viewIndexRef.current + dir;
      if (target < 0 || target > MAX_VIEWPORT_INDEX) return;
      lastTriggerAtRef.current = performance.now();
      lastTriggerDirRef.current = dir;
      goTo(target);
    };

    const onWheel = (e) => {
      const absD = Math.abs(e.deltaY);
      if (absD < 8) return;
      e.preventDefault();

      const now = performance.now();
      const dir = e.deltaY > 0 ? 1 : -1;
      const dtWheel = now - lastWheelEventAtRef.current;
      const dtTrigger = now - lastTriggerAtRef.current;
      const prevDelta = lastWheelDeltaRef.current;
      const sameDir = dir === lastTriggerDirRef.current;

      lastWheelEventAtRef.current = now;
      lastWheelDeltaRef.current = absD;

      // Absorb trailing inertia from one trackpad flick while allowing immediate multi-scrolls
      const isInertiaTail = sameDir && dtWheel < 68 && absD <= prevDelta * 1.25 && dtTrigger < 550;
      if (sameDir && (dtTrigger < 140 || isInertiaTail)) return;

      triggerStep(dir);
    };

    const onKeyDown = (e) => {
      const now = performance.now();
      if (now - lastTriggerAtRef.current < 130) return;
      if ((e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') && viewIndexRef.current < MAX_VIEWPORT_INDEX) {
        e.preventDefault();
        triggerStep(1);
      } else if ((e.key === 'ArrowUp' || e.key === 'PageUp') && viewIndexRef.current > 0) {
        e.preventDefault();
        triggerStep(-1);
      }
    };

    const onTouchStart = (e) => {
      touchStartYRef.current = e.touches[0].clientY;
    };

    const onTouchEnd = (e) => {
      if (touchStartYRef.current === null) return;
      const diff = touchStartYRef.current - e.changedTouches[0].clientY;
      touchStartYRef.current = null;
      if (performance.now() - lastTriggerAtRef.current < 140) return;
      if (diff > 28 && viewIndexRef.current < MAX_VIEWPORT_INDEX) {
        triggerStep(1);
      } else if (diff < -28 && viewIndexRef.current > 0) {
        triggerStep(-1);
      }
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      entranceCancelled = true;
      window.clearTimeout(fallbackTimer);
      entranceTweens.forEach((t) => t.kill());
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      if (activeTransTl) activeTransTl.kill();
      if (activeRevealTl) activeRevealTl.kill();
    };
  }, []);

  return (
    <main className="blue-print-stage" data-active-viewport={viewIndex + 1}>
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <filter id="chalkPorous" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="5" result="grain" />
            <feColorMatrix
              in="grain"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.6 -0.85"
              result="speckles"
            />
            <feComposite in="SourceGraphic" in2="speckles" operator="in" result="textured" />
            <feDisplacementMap in="textured" in2="grain" scale="1.15" xChannelSelector="R" yChannelSelector="G" />
          </filter>
          <filter id="chalkPorousCrisp" x="-6%" y="-6%" width="112%" height="112%">
            <feTurbulence type="fractalNoise" baseFrequency="0.95" numOctaves="2" seed="5" result="grain" />
            <feColorMatrix
              in="grain"
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 2.6 -0.35"
              result="speckles"
            />
            <feComposite in="SourceGraphic" in2="speckles" operator="in" result="textured" />
            <feDisplacementMap in="textured" in2="grain" scale="0.85" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </defs>
      </svg>

      <div className="print-grain-overlay" aria-hidden="true" />
      <WindGustCards cardRefs={windCardRefs} />

      {/* VIEWPORT 1 */}
      <section ref={vp1LayerRef} className="viewport-layer vp1-layer" aria-hidden={viewIndex !== 0}>
        <FocusBorderLines gustRef={gustRef} active={viewIndex === 0} />
        <div className="vp1-center">
          <PacificArchTitle headlineRef={headlineRef} briefRef={briefRef} />
        </div>
      </section>

      {/* VIEWPORT 2 */}
      <section ref={vp2StageRef} className="viewport-layer vp2-layer" aria-hidden={viewIndex !== 1}>
        <ViewportTwoBorder progressRef={borderProgressRef} active={viewIndex === 1} />
        <div className="vp2-portrait-col">
          <VerticalPortraitCanvas progressRef={portraitProgressRef} active={viewIndex === 1} />
        </div>
        <div className="vp2-chalk-col">
          <ChalkIntro progressRef={chalkProgressRef} active={viewIndex === 1} />
        </div>
      </section>

      {/* VIEWPORT 3 */}
      <section ref={vp3StageRef} className="viewport-layer vp3-layer" aria-hidden={viewIndex !== 2}>
        <ViewportTwoBorder progressRef={vp3BorderProgressRef} active={viewIndex === 2} />
        <div className="vp3-left-col">
          <ViewportThreeStory progressRef={vp3ChalkProgressRef} active={viewIndex === 2} />
        </div>
        <div className="vp3-right-col">
          <FlipbookPad active={viewIndex === 2} />
        </div>
      </section>

      {/* VIEWPORT 4 */}
      <section ref={vp4StageRef} className="viewport-layer vp4-layer" aria-hidden={viewIndex !== 3}>
        <ViewportTwoBorder progressRef={vp4BorderProgressRef} active={viewIndex === 3} />
        <div className="vp4-left-col">
          <EarphonesSketchCanvas progressRef={vp4SketchProgressRef} active={viewIndex === 3} />
        </div>
        <div className="vp4-right-col">
          <WorkCollageBoard />
        </div>
      </section>

      {/* VIEWPORT 5 */}
      <section ref={vp5StageRef} className="viewport-layer vp5-layer" aria-hidden={viewIndex !== 4}>
        <CliffOceanCanvas active={viewIndex === 4} canPreload={viewIndex === 3} />
        <ViewportTwoBorder progressRef={vp5BorderProgressRef} active={viewIndex === 4} />
        <div className="vp5-top-left-sky">
          <ViewportFiveContact progressRef={vp5ChalkProgressRef} active={viewIndex === 4} />
        </div>
      </section>
    </main>
  );
}
