import React, { useEffect, useState } from 'react';
import { useStudio } from '../../store/StudioContext';

interface TotwayLogoIntroProps {
  onComplete: () => void;
}

/**
 * Luxury calligraphy signature intro animation using an SVG <mask> directly over
 * the authentic high-resolution transparent Totway logo (206x197).
 *
 * Stroke order mirrors hand-signing the actual logo on warm fine-art paper:
 *  1. Minimalist baby head outline + tiny ears
 *  2. Forehead curly spiral swirl + happy smile
 *  3. Shoulder / dual-t horizontal crossbar
 *  4. First tall "t" stem
 *  5. Looped cursive "o" between the stems
 *  6. Continuous fluid signature sweep: second "t" -> "w" -> "a" -> sweeping "y" loop
 *  7. Crisp sub-mark reveal + Totway Studios title & tagline
 */
export const TotwayLogoIntro: React.FC<TotwayLogoIntroProps> = ({ onComplete }) => {
  const { theme, state } = useStudio();
  const [exiting, setExiting] = useState(false);

  const logoSrc =
    theme === 'dark' ? './assets/totway-logo-light.png?v=2' : './assets/totway-logo-dark.png?v=2';

  const triggerExit = () => {
    if (exiting) return;
    setExiting(true);
    window.setTimeout(() => {
      onComplete();
    }, 480);
  };

  useEffect(() => {
    const autoDone = window.setTimeout(() => {
      triggerExit();
    }, 3150);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === ' ' || e.key === 'Enter') {
        triggerExit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(autoDone);
      window.removeEventListener('keydown', onKey);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      role="dialog"
      aria-label="Totway Studios intro animation"
      onClick={triggerExit}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center px-6 cursor-pointer select-none transition-all duration-500 ease-out ${
        exiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'
      }`}
      style={{
        background:
          theme === 'dark'
            ? 'radial-gradient(circle at 50% 44%, #251D17 0%, #14100D 72%)'
            : 'radial-gradient(circle at 50% 44%, #FFFFFF 0%, #FAF8F5 54%, #EFE8DF 100%)',
      }}
    >
      {/* Subtle quiet-luxury framing border */}
      <div className="pointer-events-none absolute inset-5 sm:inset-10 border border-[var(--border)]/65 rounded-3xl" />

      {/* Centered Logo Stage — SVG <mask> calligraphy reveal directly over the REAL logo */}
      <div className="relative w-52 h-[198px] sm:w-64 sm:h-[245px] flex items-center justify-center">
        <svg
          viewBox="0 0 206 197"
          className="w-full h-full overflow-visible"
          role="img"
          aria-label={state.settings.business.name}
        >
          <defs>
            <mask
              id="totway-signature-mask"
              maskUnits="userSpaceOnUse"
              x="-10"
              y="-10"
              width="226"
              height="217"
            >
              <rect x="-10" y="-10" width="226" height="217" fill="black" />

              {/* 1. Baby Head Outline + Left & Right Ears */}
              <path
                d="M 52 10 C 31 10 18 24 18 45 C 12 48 12 58 19 63 C 25 73 39 79 54 79 C 70 79 84 72 89 62 C 97 58 98 46 89 44 C 89 23 74 10 52 10 Z"
                stroke="white"
                strokeWidth="16"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 310,
                    animationDuration: '0.62s',
                    animationDelay: '0.08s',
                  } as React.CSSProperties
                }
              />

              {/* 2. Curly Spiral Hair Swirl */}
              <path
                d="M 53 11 C 39 13 35 26 44 33 C 54 39 66 32 62 21 C 59 14 46 15 45 23 C 44 29 52 31 55 26"
                stroke="white"
                strokeWidth="14"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 155,
                    animationDuration: '0.44s',
                    animationDelay: '0.52s',
                  } as React.CSSProperties
                }
              />

              {/* 3. Sweet Baby Smile */}
              <path
                d="M 41 58 Q 52 73 64 58"
                stroke="white"
                strokeWidth="14"
                fill="none"
                strokeLinecap="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 50,
                    animationDuration: '0.24s',
                    animationDelay: '0.82s',
                  } as React.CSSProperties
                }
              />

              {/* 4. Shoulder / Dual-t Crossbar */}
              <path
                d="M 7 76 Q 54 75 105 75"
                stroke="white"
                strokeWidth="15"
                fill="none"
                strokeLinecap="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 110,
                    animationDuration: '0.3s',
                    animationDelay: '0.96s',
                  } as React.CSSProperties
                }
              />

              {/* 5. First tall "t" stem */}
              <path
                d="M 35 76 C 30 104 31 132 39 158"
                stroke="white"
                strokeWidth="15"
                fill="none"
                strokeLinecap="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 100,
                    animationDuration: '0.28s',
                    animationDelay: '1.16s',
                  } as React.CSSProperties
                }
              />

              {/* 6. Cursive looped "o" nestled between the two t stems */}
              <path
                d="M 55 104 C 43 103 42 124 53 124 C 63 124 64 107 54 106 C 50 116 64 119 75 107"
                stroke="white"
                strokeWidth="15"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 110,
                    animationDuration: '0.32s',
                    animationDelay: '1.34s',
                  } as React.CSSProperties
                }
              />

              {/* 7. Second tall "t" flowing seamlessly into cursive "w" */}
              <path
                d="M 65 76 C 61 106 64 136 72 153 C 77 159 84 149 87 123 C 87 141 94 155 102 145 C 110 135 115 118 114 108 C 112 101 103 106 103 116 C 103 130 112 138 125 134"
                stroke="white"
                strokeWidth="17"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 280,
                    animationDuration: '0.52s',
                    animationDelay: '1.52s',
                  } as React.CSSProperties
                }
              />

              {/* 8. Cursive "a" flowing smoothly into dramatic sweeping "y" signature tail */}
              <path
                d="M 145 123 C 133 119 125 132 134 137 C 143 141 150 128 152 122 C 150 134 157 139 167 132 C 171 128 172 123 173 121 C 172 133 178 138 186 133 C 190 130 192 124 194 121 C 190 144 185 168 175 182 C 165 194 143 190 143 173 C 143 158 164 147 200 124"
                stroke="white"
                strokeWidth="18"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="totway-mask-stroke"
                style={
                  {
                    '--len': 340,
                    animationDuration: '0.62s',
                    animationDelay: '1.88s',
                  } as React.CSSProperties
                }
              />

              {/* Safety full reveal so every fine anti-aliased edge pixel is 100% crisp */}
              <rect
                x="0"
                y="0"
                width="206"
                height="197"
                fill="white"
                className="totway-mask-full"
              />
            </mask>
          </defs>

          {/* The Authentic Uploaded Transparent Totway Logo — Revealed Stroke-by-Stroke! */}
          <image
            href={logoSrc}
            x="0"
            y="0"
            width="206"
            height="197"
            preserveAspectRatio="xMidYMid meet"
            mask="url(#totway-signature-mask)"
          />
        </svg>
      </div>

      {/* Warm caramel hairline divider + Totway Studios editorial signature */}
      <div className="totway-divider-anim w-20 h-[1.5px] bg-[var(--primary)]/75 rounded-full mt-5" />
      <div className="totway-tagline-anim text-center mt-3.5 space-y-1">
        <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--primary)]">
          {state.settings.business.name || 'Totway Studios'}
        </div>
        <p className="font-heading italic text-sm sm:text-base text-[var(--fg-muted)] tracking-wide">
          {state.settings.business.tagline || "Capturing Life's Tiniest Miracles"}
        </p>
      </div>

      {/* Subtle tap-to-skip hint */}
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          triggerExit();
        }}
        className="absolute bottom-8 sm:bottom-12 text-[11px] uppercase tracking-[0.18em] text-[var(--fg-subtle)] hover:text-[var(--primary)] transition-colors cursor-pointer"
      >
        Tap anywhere to enter
      </button>
    </div>
  );
};
