import { useEffect, useRef } from 'react';

const HEADING_TEXT = "Let's travel together";
const HEADING_CHARS = Array.from(HEADING_TEXT);

const EMAIL_LABEL = 'Connect through email';
const EMAIL_CHARS = Array.from(EMAIL_LABEL);

const GITHUB_LABEL = 'GitHub';
const GITHUB_CHARS = Array.from(GITHUB_LABEL);

const LINKEDIN_LABEL = 'LinkedIn';
const LINKEDIN_CHARS = Array.from(LINKEDIN_LABEL);

const TOTAL_CHARS =
  HEADING_CHARS.length + EMAIL_CHARS.length + GITHUB_CHARS.length + LINKEDIN_CHARS.length;

const CONTACTS = {
  emailHref: 'mailto:patnamyaswanth79@gmail.com',
  githubHref: 'https://github.com/Yaswanthpatnam',
  linkedinHref: 'https://www.linkedin.com/in/yaswanth-babu-2aa28b340',
};

/**
 * Top-left porous white chalk closing heading & contact links over the #024d95 sky,
 * written live in parallel sync with the Viewport 5 hand-drawn border.
 */
export default function ViewportFiveContact({ progressRef, active = true }) {
  const spanRefs = useRef([]);
  const underlineRefs = useRef([]);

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
        underlineRefs.current.forEach((line, idx) => {
          if (!line) return;
          const threshold = idx === 0 ? 0.62 : 0.86;
          line.style.opacity = p >= threshold ? '1' : '0';
        });
      }

      rafId = requestAnimationFrame(tick);
    };

    tick();
    return () => cancelAnimationFrame(rafId);
  }, [progressRef, active]);

  const renderChars = (chars, offset, keyPrefix) =>
    chars.map((ch, idx) => {
      const gIdx = offset + idx;
      return (
        <span
          key={`${keyPrefix}-${idx}`}
          ref={(el) => {
            spanRefs.current[gIdx] = el;
          }}
          style={{ opacity: 0 }}
        >
          {ch}
        </span>
      );
    });

  const emailOffset = HEADING_CHARS.length;
  const githubOffset = emailOffset + EMAIL_CHARS.length;
  const linkedinOffset = githubOffset + GITHUB_CHARS.length;

  return (
    <div className="vp5-contact-wrap">
      <div className="vp5-chalk-block">
        <h2 className="vp5-chalk-heading" aria-label={HEADING_TEXT}>
          {renderChars(HEADING_CHARS, 0, 'h')}
        </h2>

        <div className="vp5-contact-actions">
          <a
            href={CONTACTS.emailHref}
            className="vp5-chalk-link vp5-email-link"
            aria-label="Connect through email: patnamyaswanth79@gmail.com"
          >
            <span>{renderChars(EMAIL_CHARS, emailOffset, 'e')}</span>
            <svg
              ref={(el) => {
                underlineRefs.current[0] = el;
              }}
              className="vp5-chalk-underline"
              viewBox="0 0 220 10"
              preserveAspectRatio="none"
              aria-hidden="true"
              style={{ opacity: 0 }}
            >
              <path
                d="M2 6 C 48 2, 108 8, 165 4 C 192 2, 208 6, 218 4"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
            </svg>
          </a>

          <div className="vp5-social-row">
            <a
              href={CONTACTS.githubHref}
              target="_blank"
              rel="noopener noreferrer"
              className="vp5-chalk-link vp5-social-link"
            >
              <span>{renderChars(GITHUB_CHARS, githubOffset, 'g')}</span>
              <svg
                ref={(el) => {
                  underlineRefs.current[1] = el;
                }}
                className="vp5-chalk-underline"
                viewBox="0 0 110 10"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{ opacity: 0 }}
              >
                <path
                  d="M2 5 C 34 8, 72 2, 108 5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </a>

            <span className="vp5-chalk-sep" aria-hidden="true">
              /
            </span>

            <a
              href={CONTACTS.linkedinHref}
              target="_blank"
              rel="noopener noreferrer"
              className="vp5-chalk-link vp5-social-link"
            >
              <span>{renderChars(LINKEDIN_CHARS, linkedinOffset, 'l')}</span>
              <svg
                ref={(el) => {
                  underlineRefs.current[2] = el;
                }}
                className="vp5-chalk-underline"
                viewBox="0 0 120 10"
                preserveAspectRatio="none"
                aria-hidden="true"
                style={{ opacity: 0 }}
              >
                <path
                  d="M2 6 C 38 2, 82 8, 118 4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
