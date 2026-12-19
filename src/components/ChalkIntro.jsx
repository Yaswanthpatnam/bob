import { useEffect, useRef } from 'react';

const LEAD_TEXT = "I'm Bob.";
const BODY_TEXT =
  'I write stories, build websites, make content, film and edit videos, and travel — chasing good moments wherever they happen.';

const LEAD_CHARS = Array.from(LEAD_TEXT);
const BODY_CHARS = Array.from(BODY_TEXT);
const TOTAL_CHARS = LEAD_CHARS.length + BODY_CHARS.length;

/**
 * Chalk-piece paragraph written directly on the blue canvas in live parallel sync.
 * Uses direct DOM span opacity updates via rAF (no React re-renders per frame)
 * so the porous SVG chalk filter stays razor-fast at 60fps.
 */
export default function ChalkIntro({ progressRef, active = true }) {
  const spanRefs = useRef([]);

  useEffect(() => {
    if (!active) return;
    let rafId = 0;
    let lastCount = -1;

    const tick = () => {
      const p = Math.max(0, Math.min(1, progressRef.current));
      const count = Math.round(p * TOTAL_CHARS);

      if (count !== lastCount) {
        lastCount = count;
        for (let i = 0; i < TOTAL_CHARS; i++) {
          const el = spanRefs.current[i];
          if (el) {
            el.style.opacity = i < count ? '1' : '0';
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(rafId);
  }, [progressRef, active]);

  return (
    <div className="chalk-intro-wrap">
      <div className="chalk-text-block" aria-label={`${LEAD_TEXT} ${BODY_TEXT}`}>
        <p className="chalk-lead">
          {LEAD_CHARS.map((ch, idx) => (
            <span
              key={`l-${idx}`}
              ref={(el) => {
                spanRefs.current[idx] = el;
              }}
              style={{ opacity: 0 }}
            >
              {ch}
            </span>
          ))}
        </p>
        <p className="chalk-paragraph">
          {BODY_CHARS.map((ch, idx) => (
            <span
              key={`b-${idx}`}
              ref={(el) => {
                spanRefs.current[LEAD_CHARS.length + idx] = el;
              }}
              style={{ opacity: 0 }}
            >
              {ch}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
