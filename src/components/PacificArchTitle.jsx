import React from 'react';

/**
 * Arched retro woodblock-style display headline modeled after the "PACIFIC"
 * reference, structured in three crisp lines:
 *   Line 1: PRESENTING YOU
 *   Line 2: YASWANTH BABU
 *   Line 3: AS BOB
 */
export default function PacificArchTitle({ headlineRef, briefRef }) {
  return (
    <div className="pacific-title-wrap">
      <div ref={headlineRef} className="pacific-headline-zoom">
        <svg
          className="pacific-arch-svg"
          viewBox="0 0 960 345"
          role="img"
          aria-label="Presenting you Yaswanth Babu as Bob"
        >
          <defs>
            <filter id="pacificPrint" x="-4%" y="-6%" width="108%" height="112%">
              <feTurbulence type="fractalNoise" baseFrequency="0.065" numOctaves="3" seed="11" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="2.1" xChannelSelector="R" yChannelSelector="G" />
            </filter>
            <path id="archTop" d="M 90,82 Q 480,36 870,82" />
            <path id="archMain" d="M 30,196 Q 480,120 930,196" />
            <path id="archSub" d="M 110,286 Q 480,236 850,286" />
          </defs>

          <g filter="url(#pacificPrint)" fill="#EDE8DC">
            <text className="pacific-kicker-svg">
              <textPath href="#archTop" startOffset="50%" textAnchor="middle">
                PRESENTING YOU
              </textPath>
            </text>
            <text className="pacific-main-svg">
              <textPath href="#archMain" startOffset="50%" textAnchor="middle">
                YASWANTH BABU
              </textPath>
            </text>
            <text className="pacific-sub-svg">
              <textPath href="#archSub" startOffset="50%" textAnchor="middle">
                AS BOB
              </textPath>
            </text>
          </g>
        </svg>
      </div>

      <p ref={briefRef} className="intro-brief">
        Stories, films, travels, and quiet moments — a small window into how I notice things and bring them to life.
      </p>
    </div>
  );
}
