'use client';

import React, { useMemo } from 'react';
import Image from 'next/image';
import { Sun, CloudRain, Snowflake, Moon, Flame, Sparkles } from 'lucide-react';
import { getGreeting, getTimeOfDay } from '@/lib/format';

export type SceneMode = 'auto' | 'morning' | 'afternoon' | 'evening';
export type WeatherMode = 'clear' | 'rain' | 'snow';

type ArtworkKey = 'morning' | 'afternoon' | 'rain' | 'snow' | 'night';

interface LandscapeBannerProps {
  name: string;
  dateLabel: string;
  doneCount: number;
  totalCount: number;
  streakDays: number;
  xpToday: number;
  scene: SceneMode;
  weather: WeatherMode;
  onSceneChange: (scene: SceneMode) => void;
  onWeatherChange: (weather: WeatherMode) => void;
  compact?: boolean;
}

interface ArtworkConfig {
  src: string;
  alt: string;
  objectPosition: string;
  isDark: boolean;
  fallbackBg: string;
  scrim: string;
  mistColor: string;
  glintColor: string;
  hearthPos?: { left: string; top: string };
  lightGlow?: { left: string; top: string; color: string; size: string };
}

const ARTWORKS: Record<ArtworkKey, ArtworkConfig> = {
  morning: {
    src: '/assets/banners/morning.webp',
    alt: 'Sunlit alpine valley with calm lake, wildflowers, and hillside cottage at morning',
    objectPosition: '50% 62%',
    isDark: false,
    fallbackBg: 'linear-gradient(180deg, #C7DFEE 0%, #E7F0F2 55%, #C9D8B8 100%)',
    scrim:
      'linear-gradient(108deg, rgba(246, 248, 246, 0.72) 0%, rgba(246, 248, 246, 0.36) 36%, rgba(246, 248, 246, 0.0) 64%)',
    mistColor: 'rgba(255, 252, 244, 0.5)',
    glintColor: 'rgba(255, 250, 224, 0.85)',
    lightGlow: {
      left: '92%',
      top: '18%',
      color: 'rgba(255, 236, 178, 0.42)',
      size: '340px',
    },
  },
  afternoon: {
    src: '/assets/banners/afternoon.webp',
    alt: 'Golden-hour alpine valley with sunset peaks, glowing cottage, and reflective lake',
    objectPosition: '50% 58%',
    isDark: true,
    fallbackBg: 'linear-gradient(180deg, #5F5872 0%, #9E7C7E 55%, #4C4F43 100%)',
    scrim:
      'linear-gradient(108deg, rgba(35, 27, 44, 0.62) 0%, rgba(35, 27, 44, 0.32) 38%, rgba(35, 27, 44, 0.0) 66%)',
    mistColor: 'rgba(252, 210, 172, 0.28)',
    glintColor: 'rgba(255, 220, 152, 0.75)',
    hearthPos: { left: '84.5%', top: '57%' },
    lightGlow: {
      left: '94%',
      top: '22%',
      color: 'rgba(255, 196, 120, 0.38)',
      size: '360px',
    },
  },
  rain: {
    src: '/assets/banners/rain.webp',
    alt: 'Misty rainstorm over alpine valley lake and warm glowing hillside cottage',
    objectPosition: '50% 58%',
    isDark: true,
    fallbackBg: 'linear-gradient(180deg, #4B5F70 0%, #687E8C 55%, #2F3E42 100%)',
    scrim:
      'linear-gradient(108deg, rgba(19, 29, 40, 0.64) 0%, rgba(19, 29, 40, 0.34) 40%, rgba(19, 29, 40, 0.0) 68%)',
    mistColor: 'rgba(216, 232, 244, 0.30)',
    glintColor: 'rgba(212, 232, 248, 0.55)',
    hearthPos: { left: '81.5%', top: '60%' },
  },
  snow: {
    src: '/assets/banners/snow.webp',
    alt: 'Peaceful winter snowfall over frosted pine mountains, lake, and cozy cottage',
    objectPosition: '50% 56%',
    isDark: false,
    fallbackBg: 'linear-gradient(180deg, #DCE7F2 0%, #EEF4F8 58%, #C4D2DF 100%)',
    scrim:
      'linear-gradient(108deg, rgba(242, 247, 252, 0.78) 0%, rgba(242, 247, 252, 0.42) 38%, rgba(242, 247, 252, 0.0) 66%)',
    mistColor: 'rgba(255, 255, 255, 0.55)',
    glintColor: 'rgba(255, 255, 255, 0.85)',
    hearthPos: { left: '81%', top: '57%' },
  },
  night: {
    src: '/assets/banners/night.webp',
    alt: 'Moonlit starry alpine valley with volumetric fog, shimmering lake, and glowing cottage',
    objectPosition: '50% 52%',
    isDark: true,
    fallbackBg: 'linear-gradient(180deg, #0D1426 0%, #1B2740 55%, #111827 100%)',
    scrim:
      'linear-gradient(108deg, rgba(9, 13, 26, 0.58) 0%, rgba(9, 13, 26, 0.28) 40%, rgba(9, 13, 26, 0.0) 68%)',
    mistColor: 'rgba(182, 204, 240, 0.22)',
    glintColor: 'rgba(214, 232, 255, 0.88)',
    hearthPos: { left: '85%', top: '61%' },
    lightGlow: {
      left: '72%',
      top: '20%',
      color: 'rgba(176, 208, 255, 0.34)',
      size: '340px',
    },
  },
};

const ARTWORK_KEYS: ArtworkKey[] = ['morning', 'afternoon', 'rain', 'snow', 'night'];

export function LandscapeBanner({
  name,
  dateLabel,
  doneCount,
  totalCount,
  streakDays,
  xpToday,
  scene,
  weather,
  onSceneChange,
  onWeatherChange,
  compact = false,
}: LandscapeBannerProps) {
  const effectivePeriod = scene === 'auto' ? getTimeOfDay() : scene;

  const activeArtworkKey: ArtworkKey =
    weather === 'rain'
      ? 'rain'
      : weather === 'snow'
      ? 'snow'
      : effectivePeriod === 'evening'
      ? 'night'
      : effectivePeriod;

  const art = ARTWORKS[activeArtworkKey];
  const isDark = art.isDark;
  const pct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;
  const greetingText = getGreeting(name, effectivePeriod);

  // Subtle multi-depth rain / snow particles (deterministic for SSR hydration safety)
  const rainDrops = useMemo(
    () =>
      Array.from({ length: 34 }, (_, i) => ({
        left: (i * 29.7 + (i % 5) * 4.1) % 104,
        delay: (i * 0.19) % 1.4,
        dur: i % 3 === 0 ? 0.72 : 1.05 + (i % 4) * 0.16,
        height: i % 3 === 0 ? 28 : 18 + (i % 2) * 6,
        opacity: i % 3 === 0 ? 0.55 : 0.28,
      })),
    []
  );

  const snowFlakes = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        left: (i * 37.3 + (i % 4) * 3.5) % 102,
        delay: (i * 0.37) % 5.5,
        dur: 4.8 + (i % 5) * 0.9,
        size: i % 4 === 0 ? 4.5 : i % 2 === 0 ? 3 : 2,
        blur: i % 4 === 0 ? 'blur-[0.6px]' : '',
      })),
    []
  );

  // Subtle shimmering lake reflections synced to water position in each painting
  const waterGlints = useMemo(
    () => [
      { left: '46%', top: '72%', w: 28, delay: '0s' },
      { left: '53%', top: '76%', w: 42, delay: '0.9s' },
      { left: '49%', top: '81%', w: 34, delay: '1.7s' },
      { left: '56%', top: '85%', w: 26, delay: '2.4s' },
      { left: '43%', top: '78%', w: 22, delay: '1.3s' },
      { left: '58%', top: '73%', w: 18, delay: '2.9s' },
    ],
    []
  );

  // Delicate animated stars layered over the upper night sky
  const stars = useMemo(
    () => [
      { left: '8%', top: '12%', s: 2, d: '0s' },
      { left: '19%', top: '8%', s: 1.5, d: '1.1s' },
      { left: '28%', top: '18%', s: 2, d: '2.2s' },
      { left: '37%', top: '10%', s: 1.5, d: '0.6s' },
      { left: '46%', top: '20%', s: 2.2, d: '1.7s' },
      { left: '54%', top: '9%', s: 1.5, d: '2.6s' },
      { left: '61%', top: '16%', s: 2, d: '0.4s' },
      { left: '14%', top: '26%', s: 1.5, d: '1.9s' },
      { left: '84%', top: '11%', s: 2, d: '1.3s' },
      { left: '91%', top: '22%', s: 1.5, d: '2.8s' },
    ],
    []
  );

  // Polished glassmorphic pill styles tuned to light vs dark atmospheres
  const glassPillClass = isDark
    ? 'bg-[#101624]/42 backdrop-blur-xl border border-white/22 text-[#F8F4EC] shadow-[0_8px_24px_rgba(0,0,0,0.34),inset_0_1px_0_rgba(255,255,255,0.22)]'
    : 'bg-white/52 backdrop-blur-xl border border-white/75 text-[#22292E] shadow-[0_6px_22px_rgba(32,42,48,0.12),inset_0_1px_0_rgba(255,255,255,0.92)]';

  const glassDockClass = isDark
    ? 'bg-[#101624]/44 backdrop-blur-xl border border-white/20 shadow-[0_8px_26px_rgba(0,0,0,0.36),inset_0_1px_0_rgba(255,255,255,0.2)]'
    : 'bg-white/46 backdrop-blur-xl border border-white/70 shadow-[0_6px_22px_rgba(32,42,48,0.12),inset_0_1px_0_rgba(255,255,255,0.9)]';

  const inactiveToggleClass = isDark
    ? 'text-[#EAE4D9]/80 hover:text-white hover:bg-white/14'
    : 'text-[#394248]/85 hover:text-[#1D2429] hover:bg-white/55';

  const activeToggleClass = isDark
    ? 'bg-white/24 border border-white/35 text-white shadow-[0_2px_10px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.4)]'
    : 'bg-white/95 border border-white text-[#1E252A] shadow-[0_3px_12px_rgba(28,36,42,0.16)]';

  return (
    <section
      className={`relative w-full overflow-hidden rounded-[2rem] border transition-colors duration-700 ${
        isDark
          ? 'border-white/15 shadow-[0_14px_40px_rgba(12,15,24,0.34),inset_0_1px_0_rgba(255,255,255,0.14)]'
          : 'border-white/70 shadow-[0_14px_38px_rgba(52,48,40,0.13),inset_0_1px_0_rgba(255,255,255,0.75)]'
      } ${compact ? 'min-h-[214px]' : 'min-h-[246px] sm:min-h-[272px]'}`}
      style={{ background: art.fallbackBg }}
    >
      {/* Crossfading AAA Painterly-Realistic Artwork Layers */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {ARTWORK_KEYS.map((key) => {
          const item = ARTWORKS[key];
          const active = key === activeArtworkKey;
          return (
            <div
              key={key}
              className={`absolute inset-0 transition-opacity duration-700 ease-out ${
                active ? 'opacity-100' : 'opacity-0'
              }`}
            >
              <Image
                src={item.src}
                alt={active ? item.alt : ''}
                fill
                priority={key === 'morning' || key === 'night'}
                sizes="(max-width: 1440px) 100vw, 1440px"
                referrerPolicy="no-referrer"
                className={`object-cover ${active ? 'animate-banner-kenburns' : ''}`}
                style={{ objectPosition: item.objectPosition }}
              />
            </div>
          );
        })}
      </div>

      {/* Volumetric Atmospheric Glow (Sunbeams / Moonlight Halo) */}
      {art.lightGlow && (
        <div
          className="absolute pointer-events-none rounded-full blur-3xl transition-opacity duration-700"
          aria-hidden="true"
          style={{
            left: art.lightGlow.left,
            top: art.lightGlow.top,
            width: art.lightGlow.size,
            height: art.lightGlow.size,
            transform: 'translate(-50%, -50%)',
            background: `radial-gradient(circle, ${art.lightGlow.color} 0%, transparent 70%)`,
          }}
        />
      )}

      {/* Drifting Valley Fog / Depth Haze */}
      <div
        className="absolute inset-x-[-10%] bottom-[16%] h-[42%] pointer-events-none blur-2xl animate-mist-drift"
        aria-hidden="true"
        style={{
          background: `radial-gradient(ellipse 60% 55% at 38% 60%, ${art.mistColor} 0%, transparent 72%), radial-gradient(ellipse 50% 50% at 72% 55%, ${art.mistColor} 0%, transparent 75%)`,
        }}
      />

      {/* Delicate Animated Star Twinkles for Night */}
      {activeArtworkKey === 'night' && (
        <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
          {stars.map((st, idx) => (
            <span
              key={idx}
              className="absolute rounded-full bg-[#FAF6E8] animate-twinkle shadow-[0_0_6px_rgba(255,248,220,0.9)]"
              style={{
                left: st.left,
                top: st.top,
                width: `${st.s}px`,
                height: `${st.s}px`,
                animationDelay: st.d,
              }}
            />
          ))}
        </div>
      )}

      {/* Subtle Animated Water Reflection Shimmer */}
      <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
        {waterGlints.map((g, idx) => (
          <span
            key={idx}
            className="absolute h-[1.5px] rounded-full blur-[0.4px] animate-water-glint"
            style={{
              left: g.left,
              top: g.top,
              width: `${g.w}px`,
              background: `linear-gradient(90deg, transparent, ${art.glintColor}, transparent)`,
              animationDelay: g.delay,
            }}
          />
        ))}
      </div>

      {/* Warm Glowing Cottage Hearth Pulse */}
      {art.hearthPos && (
        <div
          className="absolute w-16 h-16 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none blur-xl animate-hearth-breathe"
          aria-hidden="true"
          style={{
            left: art.hearthPos.left,
            top: art.hearthPos.top,
            background:
              'radial-gradient(circle, rgba(255, 198, 102, 0.72) 0%, rgba(240, 140, 56, 0.25) 45%, transparent 72%)',
          }}
        />
      )}

      {/* Interactive Multi-Depth Weather Particles (Rain / Snow) */}
      {weather === 'rain' && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {rainDrops.map((pt, idx) => (
            <span
              key={idx}
              className="absolute -top-6 w-[1.2px] rounded-full bg-gradient-to-b from-transparent via-[#E5F0FA] to-[#FFFFFF]"
              style={{
                left: `${pt.left}%`,
                height: `${pt.height}px`,
                opacity: pt.opacity,
                animation: `rain-diagonal ${pt.dur}s linear ${pt.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {weather === 'snow' && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          {snowFlakes.map((pt, idx) => (
            <span
              key={idx}
              className={`absolute -top-3 rounded-full bg-white/95 shadow-[0_0_5px_rgba(255,255,255,0.6)] ${pt.blur}`}
              style={{
                left: `${pt.left}%`,
                width: `${pt.size}px`,
                height: `${pt.size}px`,
                animation: `snow-drift ${pt.dur}s ease-in-out ${pt.delay}s infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Calibrated Readability Scrim Behind Greeting & Subtle Cinematic Edge Framing */}
      <div
        className="absolute inset-0 pointer-events-none transition-opacity duration-700"
        aria-hidden="true"
        style={{ background: art.scrim }}
      />
      <div
        className="absolute inset-0 pointer-events-none rounded-[2rem]"
        aria-hidden="true"
        style={{
          boxShadow: isDark
            ? 'inset 0 1px 0 rgba(255,255,255,0.16), inset 0 -26px 40px rgba(8,12,22,0.28)'
            : 'inset 0 1px 0 rgba(255,255,255,0.75), inset 0 -18px 28px rgba(42,50,42,0.12)',
        }}
      />

      {/* Foreground Content */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-4 p-6 sm:p-8 lg:p-9">
        <div className="max-w-xl">
          <h1
            className={`font-editorial text-3xl sm:text-4xl lg:text-[2.75rem] font-normal tracking-tight leading-[1.08] text-balance ${
              isDark
                ? 'text-[#FBF7EE] [text-shadow:0_2px_18px_rgba(8,12,24,0.55)]'
                : 'text-[#1F272D] [text-shadow:0_1px_14px_rgba(255,255,255,0.75)]'
            }`}
          >
            {greetingText}
          </h1>
          <p
            className={`mt-2 text-sm sm:text-[15px] font-medium tabular-nums ${
              isDark
                ? 'text-[#E3DFD6]/92 [text-shadow:0_1px_12px_rgba(8,12,24,0.6)]'
                : 'text-[#39454E] [text-shadow:0_1px_10px_rgba(255,255,255,0.82)]'
            }`}
          >
            {dateLabel}
            <span className="mx-2 opacity-60">·</span>
            {doneCount} of {totalCount} in bloom
            <span className="mx-2 opacity-60">·</span>
            {pct}% today
          </p>
        </div>

        {/* Right Summary & Weather/Time Glassmorphic Pills */}
        <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
          <div className="flex flex-wrap items-center gap-2.5 text-sm font-medium tabular-nums">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-all duration-300 ${glassPillClass}`}
            >
              <Flame
                className={`w-4 h-4 shrink-0 ${
                  isDark ? 'text-[#F2A365] drop-shadow-[0_0_6px_rgba(242,163,101,0.45)]' : 'text-[#C86E3B]'
                }`}
              />
              {streakDays} days
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-all duration-300 ${glassPillClass}`}
            >
              <Sparkles
                className={`w-4 h-4 shrink-0 ${
                  isDark ? 'text-[#F2D27C] drop-shadow-[0_0_6px_rgba(242,210,124,0.45)]' : 'text-[#9E7B2A]'
                }`}
              />
              {xpToday} XP today
            </span>
          </div>

          <div
            className={`inline-flex items-center gap-1 p-1 rounded-full transition-all duration-300 ${glassDockClass}`}
          >
            <button
              type="button"
              onClick={() => {
                onWeatherChange('clear');
                onSceneChange(scene === 'morning' && weather === 'clear' ? 'auto' : 'morning');
              }}
              title="Morning sun"
              aria-label="Morning sun scene"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                activeArtworkKey === 'morning' ? activeToggleClass : inactiveToggleClass
              }`}
            >
              <Sun className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onWeatherChange(weather === 'rain' ? 'clear' : 'rain')}
              title="Gentle rain"
              aria-label="Toggle rain scene"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                activeArtworkKey === 'rain' ? activeToggleClass : inactiveToggleClass
              }`}
            >
              <CloudRain className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onWeatherChange(weather === 'snow' ? 'clear' : 'snow')}
              title="Soft snow"
              aria-label="Toggle snow scene"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                activeArtworkKey === 'snow' ? activeToggleClass : inactiveToggleClass
              }`}
            >
              <Snowflake className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeArtworkKey === 'night') {
                  onWeatherChange('clear');
                  onSceneChange('afternoon');
                } else {
                  onWeatherChange('clear');
                  onSceneChange('evening');
                }
              }}
              title="Moonlit night / sunset"
              aria-label="Toggle night scene"
              className={`w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 cursor-pointer ${
                activeArtworkKey === 'night' || activeArtworkKey === 'afternoon'
                  ? activeToggleClass
                  : inactiveToggleClass
              }`}
            >
              <Moon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
