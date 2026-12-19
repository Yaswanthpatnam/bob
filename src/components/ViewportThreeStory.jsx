import { useEffect, useRef } from 'react';

const PARAGRAPHS = [
  'I see almost everything the way a camera sees a scene. I love watching how people pause, move, and carry quiet moments — observing the small details, analyzing why they feel real, and turning them into stories.',
  'I started writing stories back in college. Whenever I travel, I carry that same eye with me — filming along the way, cutting the rhythm together, and coloring every frame until the mood feels right.',
  'I wanted a space of my own to gather all of it in one place.',
];

const CHAR_ARRAYS = PARAGRAPHS.map((p) => Array.from(p));
const TOTAL_CHARS = CHAR_ARRAYS.reduce((acc, arr) => acc + arr.length, 0);

/**
 * Small porous chalk story rendered directly on the blue background (left side of Viewport 3),
 * sharing the exact same chalk font and #chalkPorous texture from Viewport 2.
 */
export default function ViewportThreeStory({ progressRef, active = true }) {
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

  let globalIndex = 0;

  return (
    <div className="vp3-chalk-wrap" aria-label={PARAGRAPHS.join(' ')}>
      <div className="vp3-chalk-block">
        {CHAR_ARRAYS.map((chars, pIdx) => (
          <p key={pIdx} className="vp3-chalk-para">
            {chars.map((ch, cIdx) => {
              const idx = globalIndex++;
              return (
                <span
                  key={`${pIdx}-${cIdx}`}
                  ref={(el) => {
                    spanRefs.current[idx] = el;
                  }}
                  style={{ opacity: 0 }}
                >
                  {ch}
                </span>
              );
            })}
          </p>
        ))}
      </div>
    </div>
  );
}
