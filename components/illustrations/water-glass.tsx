'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { Minus, Plus, ChevronUp, ChevronDown } from 'lucide-react';
import type { WaterUnitOption } from '@/lib/types';
import { sfx } from '@/lib/sound-engine';

interface WaterGlassWidgetProps {
  glasses: number;
  goalGlasses: number;
  servingMl: number;
  unit: WaterUnitOption;
  onChange: (nextGlasses: number) => void;
  onToggleUnit: () => void;
}

const GLASS_CX = 110;
const GLASS_RIM_Y = 50;
const GLASS_INNER_FLOOR_Y = 203;
const GLASS_MAX_WATER_HEIGHT = 141; // full surface rests at y=62 (12px below rim)

function halfWidthAtY(y: number): number {
  const t = Math.max(0, Math.min(1, (y - GLASS_RIM_Y) / 145));
  return 52 - 13 * t;
}

// Seamless 120px period wave paths spanning x=20..380 (3 periods)
const BACK_WAVE_PATH =
  'M20 0 q 30 -6.4 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 V185 H20 Z';
const FRONT_WAVE_PATH =
  'M20 2 q 30 -5.2 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0 V185 H20 Z';
const FRONT_WAVE_CREST =
  'M20 2 q 30 -5.2 60 0 t 60 0 t 60 0 t 60 0 t 60 0 t 60 0';

function IceCube({
  size,
  gradientId,
  backTint = false,
}: {
  size: number;
  gradientId: string;
  backTint?: boolean;
}) {
  const half = size / 2;
  const r = Math.max(3, size * 0.24);
  return (
    <g>
      <rect
        x={-half}
        y={-half}
        width={size}
        height={size}
        rx={r}
        fill={`url(#${gradientId})`}
        stroke="rgba(255,255,255,0.85)"
        strokeWidth={backTint ? 0.85 : 1.15}
        opacity={backTint ? 0.72 : 0.9}
      />
      {/* Top translucent bevel plane */}
      <path
        d={`M ${-half + r * 0.55} ${-half + 1.4} L ${half - r * 0.55} ${-half + 1.4} L ${half - r * 0.95} ${-half + size * 0.34} L ${-half + r * 0.95} ${-half + size * 0.34} Z`}
        fill="#FFFFFF"
        opacity={backTint ? 0.28 : 0.44}
      />
      {/* Crisp upper-left specular glint */}
      <path
        d={`M ${-half + 2.6} ${-half + size * 0.45} L ${-half + 2.6} ${-half + r + 0.5} Q ${-half + 2.6} ${-half + 2.4} ${-half + r + 0.5} ${-half + 2.4}`}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={backTint ? 1.1 : 1.5}
        strokeLinecap="round"
        opacity={backTint ? 0.55 : 0.88}
      />
    </g>
  );
}

export function WaterGlassWidget({
  glasses,
  goalGlasses,
  servingMl,
  unit,
  onChange,
  onToggleUnit,
}: WaterGlassWidgetProps) {
  const [pouring, setPouring] = useState(false);
  const [pourId, setPourId] = useState(0);
  const pourTimerRef = useRef<number | null>(null);
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');

  const clipId = `glass-clip-${uid}`;
  const waterGradId = `water-fill-${uid}`;
  const backWaveGradId = `wave-back-${uid}`;
  const iceGradId = `ice-grad-${uid}`;
  const iceBackGradId = `ice-back-${uid}`;
  const streamGradId = `stream-grad-${uid}`;
  const carafeWaterId = `carafe-water-${uid}`;

  useEffect(() => {
    return () => {
      if (pourTimerRef.current !== null) {
        window.clearTimeout(pourTimerRef.current);
      }
    };
  }, []);

  const ratio = Math.max(0, Math.min(1, goalGlasses > 0 ? glasses / goalGlasses : 0));
  const waterHeight = ratio * GLASS_MAX_WATER_HEIGHT;
  const waterY = GLASS_INNER_FLOOR_Y - waterHeight;

  // Inner tapered glass half-width right around the floating meniscus
  const surfaceHalfW = halfWidthAtY(Math.min(195, Math.max(GLASS_RIM_Y, waterY + 8)));

  // Buoyant ice cube coordinates strictly clamped inside tapered walls & above bottom floor
  const cube1Visible = waterHeight >= 14;
  const cube2Visible = waterHeight >= 22;
  const cube3Visible = waterHeight >= 40;

  const cube1X = GLASS_CX - Math.min(18, Math.max(0, surfaceHalfW - 15) * 0.56);
  const cube2X = GLASS_CX + Math.min(18, Math.max(0, surfaceHalfW - 14) * 0.56);
  const cube3X = GLASS_CX + 1;

  const cube1Y = Math.min(6, Math.max(-2, waterHeight - 13.5));
  const cube2Y = Math.min(7, Math.max(-1, waterHeight - 14));
  const cube3Y = Math.min(12.5, Math.max(2, waterHeight - 15));

  // Stream lands smoothly at exact center of the live water surface
  const streamEndY = Math.min(200, Math.max(54, waterY + 3));
  const streamPath = `M 112.5 18 Q 110.2 38 ${GLASS_CX} ${streamEndY}`;

  // Surface ripple horizontal radius capped inside the tapered walls
  const rippleRx = Math.max(12, Math.min(39, surfaceHalfW * 0.78));

  const handleAdd = () => {
    if (pourTimerRef.current !== null) {
      window.clearTimeout(pourTimerRef.current);
    }
    setPourId((prev) => prev + 1);
    setPouring(true);
    sfx.waterPour();
    onChange(Math.min(50, glasses + 1));
    pourTimerRef.current = window.setTimeout(() => {
      setPouring(false);
      pourTimerRef.current = null;
    }, 1160);
  };

  const handleRemove = () => {
    if (glasses <= 0) return;
    sfx.microTick(0.84);
    onChange(Math.max(0, glasses - 1));
  };

  const displayText =
    unit === 'ml'
      ? `${Math.round(glasses * servingMl)} of ${Math.round(goalGlasses * servingMl)} ml`
      : `${glasses} of ${goalGlasses} glasses`;

  return (
    <div className="daybloom-card p-6 flex flex-col justify-between h-full">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="font-editorial text-2xl text-ink leading-tight">Drink water</h2>
          <p className="text-sm text-ink-muted tabular-nums mt-0.5">{displayText}</p>
        </div>
        <button
          type="button"
          onClick={onToggleUnit}
          title="Switch between glasses and ml"
          className="w-8 h-10 rounded-full bg-sand hover:bg-muted-blue/60 flex flex-col items-center justify-center text-ink-muted transition-colors shrink-0"
          aria-label="Toggle water units"
        >
          <ChevronUp className="w-3.5 h-3.5 -mb-1" />
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Illustrated Glass + Natural Pouring Stream */}
      <div className="relative flex items-center justify-center my-4 min-h-[214px] pt-2">
        <svg viewBox="0 0 220 220" className="w-48 h-48 overflow-visible" aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <path d="M58 50 L162 50 L149 195 Q148 203 139 203 L81 203 Q72 203 71 195 Z" />
            </clipPath>
            <linearGradient id={waterGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#9ECAE8" stopOpacity="0.96" />
              <stop offset="45%" stopColor="#75A9D3" stopOpacity="0.97" />
              <stop offset="100%" stopColor="#4F84B4" stopOpacity="0.98" />
            </linearGradient>
            <linearGradient id={backWaveGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#B8D8EE" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#79ACD6" stopOpacity="0.6" />
            </linearGradient>
            <linearGradient id={iceGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#F5FBFF" stopOpacity="0.92" />
              <stop offset="55%" stopColor="#DCEEF9" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#B6D8EE" stopOpacity="0.66" />
            </linearGradient>
            <linearGradient id={iceBackGradId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EAF5FC" stopOpacity="0.78" />
              <stop offset="100%" stopColor="#A9CDE5" stopOpacity="0.58" />
            </linearGradient>
            <linearGradient id={streamGradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#A9D2EE" />
              <stop offset="60%" stopColor="#7AB0DC" />
              <stop offset="100%" stopColor="#8EC0E5" />
            </linearGradient>
            <linearGradient id={carafeWaterId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#95C3E4" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#6398C6" stopOpacity="0.9" />
            </linearGradient>
          </defs>

          {/* Back rim ellipse (behind water & stream for 3D depth) */}
          <ellipse
            cx={GLASS_CX}
            cy={GLASS_RIM_Y}
            rx={56}
            ry={6.5}
            className="fill-sky-100/35 dark:fill-sky-200/10 stroke-slate-300 dark:stroke-slate-400/50"
            strokeWidth="1.6"
          />

          {/* Soft glass outer body */}
          <path
            d="M54 50 L166 50 L153 198 Q152 208 142 208 L78 208 Q68 208 67 198 Z"
            className="fill-sky-100/55 dark:fill-sky-200/12 stroke-slate-300 dark:stroke-slate-400/55"
            strokeWidth="1.9"
          />

          {/* Water body, wavy meniscus, buoyant ice cubes & bubbles clipped inside tapered glass */}
          <g clipPath={`url(#${clipId})`}>
            <g
              className="water-glass-level transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateY(${waterY}px)` }}
            >
              {/* Meniscus slosh wrapper triggered when pour stream lands */}
              <g
                key={pouring ? `slosh-${pourId}` : 'slosh-idle'}
                className={pouring ? 'animate-glass-meniscus-slosh' : undefined}
                style={pouring ? { animationDelay: '300ms' } : undefined}
              >
                {/* Back drifting wave layer */}
                <g className="animate-glass-wave-back">
                  <path d={BACK_WAVE_PATH} fill={`url(#${backWaveGradId})`} />
                </g>

                {/* Back submerged ice cube (depth layer) */}
                {cube3Visible && (
                  <g
                    className="transition-all duration-500 ease-out"
                    style={{
                      transform: `translate(${cube3X}px, ${cube3Y}px)`,
                    }}
                  >
                    <g
                      key={pouring ? `dip3-${pourId}` : 'dip3-idle'}
                      className={pouring ? 'animate-glass-ice-dip' : undefined}
                      style={
                        pouring
                          ? ({
                              animationDelay: '330ms',
                              '--dip-x': '1px',
                              '--dip-y': '6.5px',
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      <g className="animate-glass-ice-c">
                        <IceCube size={15} gradientId={iceBackGradId} backTint />
                      </g>
                    </g>
                  </g>
                )}

                {/* Foreground buoyant floating ice cubes */}
                {cube1Visible && (
                  <g
                    className="transition-transform duration-500 ease-out"
                    style={{
                      transform: `translate(${cube1X}px, ${cube1Y}px)`,
                    }}
                  >
                    <g
                      key={pouring ? `dip1-${pourId}` : 'dip1-idle'}
                      className={pouring ? 'animate-glass-ice-dip' : undefined}
                      style={
                        pouring
                          ? ({
                              animationDelay: '305ms',
                              '--dip-x': '-3px',
                              '--dip-y': '4.8px',
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      <g className="animate-glass-ice-a">
                        <IceCube size={19} gradientId={iceGradId} />
                      </g>
                    </g>
                  </g>
                )}

                {cube2Visible && (
                  <g
                    className="transition-transform duration-500 ease-out"
                    style={{
                      transform: `translate(${cube2X}px, ${cube2Y}px)`,
                    }}
                  >
                    <g
                      key={pouring ? `dip2-${pourId}` : 'dip2-idle'}
                      className={pouring ? 'animate-glass-ice-dip' : undefined}
                      style={
                        pouring
                          ? ({
                              animationDelay: '325ms',
                              '--dip-x': '3px',
                              '--dip-y': '4.5px',
                            } as React.CSSProperties)
                          : undefined
                      }
                    >
                      <g className="animate-glass-ice-b">
                        <IceCube size={17} gradientId={iceGradId} />
                      </g>
                    </g>
                  </g>
                )}

                {/* Front drifting wavy liquid surface & main body */}
                <g className="animate-glass-wave-front">
                  <path d={FRONT_WAVE_PATH} fill={`url(#${waterGradId})`} />
                  <path
                    d={FRONT_WAVE_CREST}
                    fill="none"
                    stroke="rgba(236,247,255,0.9)"
                    strokeWidth="2.1"
                    strokeLinecap="round"
                  />
                </g>

                {/* Submerged aeration bubbles clearly visible rising inside the water */}
                {pouring && (
                  <g key={`bubbles-${pourId}`} fill="#FFFFFF">
                    {[
                      { cx: GLASS_CX - 10, cy: 14, r: 2.3, delay: 320, bx: -5, bx2: -9 },
                      { cx: GLASS_CX + 8, cy: 18, r: 2.0, delay: 360, bx: 5, bx2: 8 },
                      { cx: GLASS_CX - 3, cy: 24, r: 2.6, delay: 400, bx: -3, bx2: -4 },
                      { cx: GLASS_CX + 14, cy: 22, r: 1.7, delay: 430, bx: 6, bx2: 10 },
                      { cx: GLASS_CX - 16, cy: 20, r: 1.6, delay: 460, bx: -6, bx2: -8 },
                      { cx: GLASS_CX + 2, cy: 12, r: 2.1, delay: 340, bx: 3, bx2: 2 },
                    ].map((b, idx) => (
                      <circle
                        key={idx}
                        cx={b.cx}
                        cy={b.cy}
                        r={b.r}
                        className="animate-glass-bubble"
                        style={
                          {
                            animationDelay: `${b.delay}ms`,
                            '--bx': `${b.bx}px`,
                            '--bx2': `${b.bx2}px`,
                          } as React.CSSProperties
                        }
                      />
                    ))}
                  </g>
                )}

                {/* Faint vertical depth shadow aligned with inner glass walls */}
                <rect x="58" y="2" width="12" height="175" fill="#4679A7" opacity="0.14" />
                <rect x="150" y="2" width="12" height="175" fill="#4679A7" opacity="0.11" />
              </g>
            </g>

            {/* Subtle thick glass bottom interior refraction */}
            <path
              d="M72 194 Q110 202 148 194"
              fill="none"
              stroke="rgba(255,255,255,0.45)"
              strokeWidth="2"
            />
          </g>

          {/* Impact ripples & delicate crown splash droplets right on the surface */}
          {pouring && (
            <g
              key={`impact-${pourId}`}
              className="water-glass-level transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateY(${waterY}px)` }}
            >
              {/* Elliptical surface ripples constrained strictly inside tapered glass width */}
              <ellipse
                cx={GLASS_CX}
                cy={1.5}
                rx={rippleRx}
                ry={4.4}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth="1.6"
                className="animate-glass-ripple"
                style={{ animationDelay: '305ms' }}
              />
              <ellipse
                cx={GLASS_CX}
                cy={1.5}
                rx={rippleRx * 0.72}
                ry={3.4}
                fill="none"
                stroke="#E4F3FC"
                strokeWidth="1.3"
                className="animate-glass-ripple"
                style={{ animationDelay: '470ms' }}
              />
              {/* Tiny crown splash droplets arcing off impact point */}
              {[
                { sx1: -5, sy1: -11, sx2: -12, sy2: -14, sx3: -17, r: 2.0, delay: 320 },
                { sx1: 6, sy1: -10, sx2: 13, sy2: -13, sx3: 18, r: 1.9, delay: 350 },
                { sx1: -3, sy1: -14, sx2: -7, sy2: -18, sx3: -10, r: 1.4, delay: 430 },
                { sx1: 4, sy1: -12, sx2: 8, sy2: -16, sx3: 11, r: 1.4, delay: 470 },
              ].map((d, idx) => (
                <circle
                  key={idx}
                  cx={GLASS_CX}
                  cy={0}
                  r={d.r}
                  fill="#BFE0F5"
                  stroke="#FFFFFF"
                  strokeWidth="0.6"
                  className="animate-glass-splash"
                  style={
                    {
                      animationDelay: `${d.delay}ms`,
                      '--sx1': `${d.sx1}px`,
                      '--sy1': `${d.sy1}px`,
                      '--sx2': `${d.sx2}px`,
                      '--sy2': `${d.sy2}px`,
                      '--sx3': `${d.sx3}px`,
                    } as React.CSSProperties
                  }
                />
              ))}
            </g>
          )}

          {/* Falling water stream (outside rotating carafe group, lands squarely at glass center) */}
          {pouring && (
            <g key={`stream-${pourId}`} strokeLinecap="round" fill="none">
              <path
                d={streamPath}
                stroke={`url(#${streamGradId})`}
                strokeWidth="5.2"
                pathLength={1}
                strokeDasharray="1"
                className="animate-glass-stream"
              />
              <path
                d={streamPath}
                stroke="#E4F4FD"
                strokeWidth="1.9"
                pathLength={1}
                strokeDasharray="1"
                opacity="0.82"
                className="animate-glass-stream"
              />
            </g>
          )}

          {/* Tilted pouring carafe pivoting cleanly around its spout lip (113, 18) */}
          {pouring && (
            <g
              key={`carafe-${pourId}`}
              className="animate-pour-carafe"
              style={{ transformOrigin: '113px 18px' }}
            >
              <g transform="translate(113 18) rotate(-62)">
                {/* Water visible inside carafe */}
                <path
                  d="M 1 11 L 23 19 L 25 47 Q 25 53 19 53 L 3 53 Q -3 53 -3 47 L -2 24 Z"
                  fill={`url(#${carafeWaterId})`}
                />
                {/* Carafe glass outline */}
                <path
                  d="M 0 0 Q 2 9 2 14 C -3 21 -5 29 -4 47 Q -4 54 3 54 L 19 54 Q 26 54 26 47 C 27 29 25 21 20 14 Q 20 8 22 0 Z"
                  className="fill-sky-100/45 dark:fill-sky-200/18 stroke-[#7EA4C5] dark:stroke-[#9CC0DE]"
                  strokeWidth="1.9"
                  strokeLinejoin="round"
                />
                {/* Carafe handle */}
                <path
                  d="M 25 21 Q 39 22 37 38 Q 35 46 25 46"
                  fill="none"
                  className="stroke-[#7EA4C5] dark:stroke-[#9CC0DE]"
                  strokeWidth="2.3"
                  strokeLinecap="round"
                />
                {/* Crisp highlight on carafe belly */}
                <path
                  d="M 2 22 L 1 46"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </g>
            </g>
          )}

          {/* Front rim edge highlight */}
          <path
            d={`M ${GLASS_CX - 56} ${GLASS_RIM_Y} A 56 6.5 0 0 0 ${GLASS_CX + 56} ${GLASS_RIM_Y}`}
            fill="none"
            className="stroke-slate-300/95 dark:stroke-slate-300/60"
            strokeWidth="2"
          />

          {/* Glass specular reflections & heavy base contour */}
          <path
            d="M 65 62 L 73 190"
            stroke="#FFFFFF"
            strokeWidth="4.2"
            strokeLinecap="round"
            opacity="0.58"
          />
          <path
            d="M 155 62 L 147 190"
            stroke="#FFFFFF"
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.34"
          />
          <path
            d="M 73 201 Q 110 209 147 201"
            fill="none"
            className="stroke-slate-400/55 dark:stroke-slate-300/35"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-2.5">
        <button
          type="button"
          onClick={handleRemove}
          disabled={glasses <= 0}
          aria-label="Remove one glass"
          className="w-11 h-11 rounded-full bg-sand text-ink flex items-center justify-center hover:bg-muted-blue/60 disabled:opacity-40 transition-colors shrink-0"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleAdd}
          className="flex-1 h-11 rounded-full bg-[#628FB8] hover:bg-[#537FA6] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Pour a glass
        </button>
      </div>
    </div>
  );
}
