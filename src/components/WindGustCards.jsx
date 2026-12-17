import React from 'react';

/**
 * Layered wind-gust / pushed-card sheets that sweep from bottom to top
 * during the single-scroll transition, giving physical upward air pressure.
 */
export default function WindGustCards({ cardRefs }) {
  const cards = [
    { left: '6%', width: '24%', tint: 'rgba(240, 239, 237, 0.10)', rot: '-4deg' },
    { left: '24%', width: '32%', tint: 'rgba(111, 174, 232, 0.14)', rot: '2.5deg' },
    { left: '48%', width: '28%', tint: 'rgba(240, 239, 237, 0.08)', rot: '-2deg' },
    { left: '70%', width: '24%', tint: 'rgba(1, 35, 74, 0.35)', rot: '3.5deg' },
  ];

  return (
    <div className="wind-gust-layer" aria-hidden="true">
      {cards.map((card, i) => (
        <div
          key={i}
          ref={(el) => {
            if (cardRefs.current) cardRefs.current[i] = el;
          }}
          className="wind-card-sheet"
          style={{
            left: card.left,
            width: card.width,
            backgroundColor: card.tint,
            '--card-rot': card.rot,
          }}
        />
      ))}
    </div>
  );
}
