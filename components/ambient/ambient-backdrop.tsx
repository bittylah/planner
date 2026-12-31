'use client';

import React, { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { useAmbient, type AmbientIntensity, type AmbientTheme } from './ambient-context';

function subscribeReducedMotion(onChange: () => void): () => void {
  if (typeof window === 'undefined' || !window.matchMedia) return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getReducedMotionServerSnapshot(): boolean {
  return false;
}

interface Particle {
  x: number;
  y: number;
  depth: number; // 0.35 (far) to 1.0 (near)
  size: number;
  speedY: number;
  speedX: number;
  driftPhase: number;
  driftAmp: number;
  rotation: number;
  rotSpeed: number;
  tumblePhase: number;
  tumbleSpeed: number;
  opacity: number;
  colorIndex: number;
  variant: number; // e.g., petal vs bud vs mote
}

interface Ripple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const AUTUMN_LEAVES_LIGHT = ['#C87B3A', '#B85D3B', '#D4A14B', '#A65336', '#C98A42'];
const AUTUMN_LEAVES_DARK = ['#DC9454', '#CC7350', '#E0B462', '#BA6B49', '#D69F58'];

const SPRING_PETALS_LIGHT = ['#E8B9BE', '#F2D2CE', '#F8EBE2', '#DCE6D5', '#C7DABF'];
const SPRING_PETALS_DARK = ['#E6B6BF', '#F0D0CA', '#F4E4DC', '#A6C29F', '#BBD1B4'];

function getParticleCount(theme: AmbientTheme, intensity: AmbientIntensity, width: number): number {
  if (intensity === 'off') return 0;
  const scale = width < 640 ? 0.58 : width < 1024 ? 0.82 : 1;
  const base: Record<AmbientTheme, { subtle: number; rich: number }> = {
    snow: { subtle: 36, rich: 76 },
    rain: { subtle: 44, rich: 92 },
    autumn: { subtle: 20, rich: 42 },
    spring: { subtle: 28, rich: 58 },
  };
  return Math.max(8, Math.round(base[theme][intensity] * scale));
}

function createParticle(
  theme: AmbientTheme,
  width: number,
  height: number,
  scatterY: boolean
): Particle {
  const depth = 0.35 + Math.random() * 0.65;
  const x = Math.random() * (width + 60) - 30;
  const y = scatterY ? Math.random() * height : -30 - Math.random() * 80;

  if (theme === 'snow') {
    return {
      x,
      y,
      depth,
      size: 1.6 + depth * 4.4,
      speedY: 16 + depth * 32,
      speedX: (Math.random() - 0.5) * 6,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 12 + depth * 22,
      rotation: 0,
      rotSpeed: 0,
      tumblePhase: 0,
      tumbleSpeed: 0,
      opacity: 0.32 + depth * 0.52,
      colorIndex: Math.floor(Math.random() * 2),
      variant: depth < 0.58 ? 0 : 1,
    };
  }

  if (theme === 'rain') {
    return {
      x: Math.random() * (width + 220) - 40,
      y: scatterY ? Math.random() * height : -40 - Math.random() * 140,
      depth,
      size: 14 + depth * 24, // streak length
      speedY: 360 + depth * 320,
      speedX: -(68 + depth * 64),
      driftPhase: 0,
      driftAmp: 0,
      rotation: 0,
      rotSpeed: 0,
      tumblePhase: 0,
      tumbleSpeed: 0,
      opacity: 0.14 + depth * 0.24,
      colorIndex: 0,
      variant: 0,
    };
  }

  if (theme === 'autumn') {
    return {
      x,
      y,
      depth,
      size: 7 + depth * 11,
      speedY: 18 + depth * 28,
      speedX: 6 + depth * 12,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 20 + depth * 26,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.9,
      tumblePhase: Math.random() * Math.PI * 2,
      tumbleSpeed: 0.8 + Math.random() * 1.4,
      opacity: 0.36 + depth * 0.44,
      colorIndex: Math.floor(Math.random() * 5),
      variant: Math.random() > 0.48 ? 1 : 0, // 0: oval leaf, 1: maple-like 3-lobe leaf
    };
  }

  // Spring (petals, buds, and soft botanical light motes)
  const roll = Math.random();
  const variant = roll < 0.56 ? 0 : roll < 0.8 ? 1 : 2; // 0: petal, 1: tiny leaf/bud, 2: light mote
  return {
    x,
    y: scatterY
      ? Math.random() * height
      : variant === 2
      ? height + 20 + Math.random() * 50
      : -24 - Math.random() * 60,
    depth,
    size: variant === 2 ? 2 + depth * 3.8 : 5 + depth * 7.5,
    speedY: variant === 2 ? -(10 + depth * 16) : 13 + depth * 22,
    speedX: 4 + (Math.random() - 0.35) * 12,
    driftPhase: Math.random() * Math.PI * 2,
    driftAmp: 14 + depth * 20,
    rotation: Math.random() * Math.PI * 2,
    rotSpeed: (Math.random() - 0.5) * 0.8,
    tumblePhase: Math.random() * Math.PI * 2,
    tumbleSpeed: 0.7 + Math.random() * 1.2,
    opacity: variant === 2 ? 0.25 + depth * 0.42 : 0.38 + depth * 0.42,
    colorIndex: variant === 1 ? 3 + Math.floor(Math.random() * 2) : Math.floor(Math.random() * 3),
    variant,
  };
}

function drawLeafPath(ctx: CanvasRenderingContext2D, size: number, variant: number) {
  ctx.beginPath();
  if (variant === 0) {
    // Graceful pointed oval autumn leaf
    ctx.moveTo(0, -size * 0.9);
    ctx.bezierCurveTo(size * 0.65, -size * 0.5, size * 0.65, size * 0.5, 0, size * 0.92);
    ctx.bezierCurveTo(-size * 0.65, size * 0.5, -size * 0.65, -size * 0.5, 0, -size * 0.9);
    ctx.closePath();
  } else {
    // Stylized soft 3-lobed maple silhouette
    ctx.moveTo(0, size * 0.88);
    ctx.quadraticCurveTo(-size * 0.2, size * 0.35, -size * 0.82, size * 0.16);
    ctx.quadraticCurveTo(-size * 0.42, -size * 0.12, -size * 0.55, -size * 0.52);
    ctx.quadraticCurveTo(-size * 0.18, -size * 0.32, 0, -size * 0.95);
    ctx.quadraticCurveTo(size * 0.18, -size * 0.32, size * 0.55, -size * 0.52);
    ctx.quadraticCurveTo(size * 0.42, -size * 0.12, size * 0.82, size * 0.16);
    ctx.quadraticCurveTo(size * 0.2, size * 0.35, 0, size * 0.88);
    ctx.closePath();
  }
}

function SnowStringLights({ reduceMotion, isDark }: { reduceMotion: boolean; isDark: boolean }) {
  const bulbs = useMemo(
    () =>
      Array.from({ length: 18 }, (_, i) => {
        const pct = ((i + 0.5) / 18) * 100;
        // Soft natural swag curve dipping between anchors
        const local = ((i % 6) + 0.5) / 6;
        const drop = 10 + Math.sin(local * Math.PI) * 17;
        const warm = i % 3 === 0 ? '#F9E6B8' : i % 3 === 1 ? '#F6D39A' : '#FFF4DC';
        return { pct, drop, warm, delay: (i * 0.47) % 4 };
      }),
    []
  );

  return (
    <div
      className="fixed inset-x-0 top-0 h-14 pointer-events-none overflow-hidden no-print"
      aria-hidden="true"
    >
      {/* Delicate draped wire */}
      <svg
        viewBox="0 0 1200 54"
        preserveAspectRatio="none"
        className="w-full h-12 block"
      >
        <path
          d="M0 10 Q200 42 400 10 Q600 42 800 10 Q1000 42 1200 10"
          fill="none"
          stroke={isDark ? 'rgba(242,238,228,0.18)' : 'rgba(120,110,95,0.2)'}
          strokeWidth="1.2"
        />
      </svg>

      {/* Soft glowing warm bulbs */}
      {bulbs.map((b, idx) => (
        <span
          key={idx}
          className={`absolute rounded-full ${reduceMotion ? '' : 'animate-twinkle'}`}
          style={{
            left: `${b.pct}%`,
            top: `${b.drop}px`,
            width: '6px',
            height: '8px',
            marginLeft: '-3px',
            backgroundColor: b.warm,
            boxShadow: isDark
              ? `0 0 10px 3px rgba(249, 224, 158, 0.55), 0 0 22px 6px rgba(246, 200, 120, 0.22)`
              : `0 0 8px 2px rgba(242, 202, 126, 0.52), 0 0 16px 4px rgba(235, 190, 110, 0.22)`,
            animationDuration: `${3.2 + (idx % 4) * 0.65}s`,
            animationDelay: `${b.delay}s`,
            opacity: isDark ? 0.92 : 0.84,
          }}
        />
      ))}
    </div>
  );
}

function SpringBotanicalAccents({ isDark }: { isDark: boolean }) {
  const stroke = isDark ? 'rgba(165, 196, 175, 0.14)' : 'rgba(104, 138, 114, 0.16)';
  const blossom = isDark ? 'rgba(232, 184, 196, 0.18)' : 'rgba(232, 178, 186, 0.28)';

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden no-print" aria-hidden="true">
      {/* Bottom-left delicate fern/meadow stem */}
      <svg
        viewBox="0 0 180 180"
        className="absolute -left-6 -bottom-4 w-44 h-44 opacity-90"
      >
        <path
          d="M24 180 Q36 118 82 54"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="44" cy="128" rx="14" ry="5.5" transform="rotate(-38 44 128)" fill={stroke} />
        <ellipse cx="58" cy="108" rx="13" ry="5" transform="rotate(24 58 108)" fill={stroke} />
        <ellipse cx="62" cy="88" rx="12" ry="4.5" transform="rotate(-44 62 88)" fill={stroke} />
        <ellipse cx="78" cy="70" rx="10" ry="4" transform="rotate(18 78 70)" fill={stroke} />
        <circle cx="82" cy="54" r="7" fill={blossom} />
        <circle cx="90" cy="49" r="5" fill={blossom} />
        <circle cx="76" cy="46" r="4.5" fill={blossom} />
      </svg>

      {/* Bottom-right whisper blossom sprig */}
      <svg
        viewBox="0 0 160 160"
        className="absolute -right-5 -bottom-4 w-40 h-40 opacity-85"
      >
        <path
          d="M142 160 Q124 106 78 56"
          fill="none"
          stroke={stroke}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="118" cy="116" rx="13" ry="5" transform="rotate(34 118 116)" fill={stroke} />
        <ellipse cx="102" cy="96" rx="12" ry="4.5" transform="rotate(-26 102 96)" fill={stroke} />
        <ellipse cx="90" cy="74" rx="10" ry="4" transform="rotate(42 90 74)" fill={stroke} />
        <circle cx="78" cy="56" r="6.5" fill={blossom} />
        <circle cx="70" cy="51" r="4.5" fill={blossom} />
      </svg>
    </div>
  );
}

export function AmbientBackdrop() {
  const { theme, intensity, reduceMotion, stringLights, hydrated, isDark } = useAmbient();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const osReducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    getReducedMotionServerSnapshot
  );

  const effectiveReduced = reduceMotion || osReducedMotion;

  useEffect(() => {
    if (!hydrated || intensity === 'off') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
    let particles: Particle[] = [];
    let ripples: Ripple[] = [];
    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let rippleTimer = 0;

    const setupSize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const count = getParticleCount(theme, intensity, width);
      particles = Array.from({ length: count }, () =>
        createParticle(theme, width, height, true)
      );
      ripples = [];
    };

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      if (theme === 'snow') {
        for (const p of particles) {
          ctx.save();
          ctx.globalAlpha = p.opacity;

          if (p.depth < 0.56) {
            // Far depth-blurred soft flake
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 1.9);
            g.addColorStop(0, isDark ? 'rgba(244,248,255,0.95)' : 'rgba(255,255,255,0.95)');
            g.addColorStop(
              0.55,
              isDark ? 'rgba(216,230,248,0.45)' : 'rgba(186,208,228,0.42)'
            );
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 1.9, 0, Math.PI * 2);
            ctx.fill();
          } else {
            // Mid/near crisp snowflake with delicate halo
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size * 1.35);
            g.addColorStop(0, isDark ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,1)');
            g.addColorStop(
              0.7,
              isDark ? 'rgba(220,234,250,0.65)' : 'rgba(182,205,228,0.52)'
            );
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * 1.35, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
        return;
      }

      if (theme === 'rain') {
        ctx.save();
        ctx.lineCap = 'round';
        for (const p of particles) {
          const dx = (p.speedX / p.speedY) * p.size;
          const grad = ctx.createLinearGradient(p.x, p.y, p.x + dx, p.y + p.size);
          if (isDark) {
            grad.addColorStop(0, 'rgba(195, 218, 238, 0)');
            grad.addColorStop(1, `rgba(210, 228, 244, ${p.opacity})`);
          } else {
            grad.addColorStop(0, 'rgba(98, 126, 152, 0)');
            grad.addColorStop(1, `rgba(92, 118, 144, ${p.opacity * 1.05})`);
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = 0.75 + p.depth * 0.65;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + dx, p.y + p.size);
          ctx.stroke();
        }

        // Subtle glass/surface shimmer ripples
        for (const r of ripples) {
          ctx.strokeStyle = isDark
            ? `rgba(212, 230, 246, ${r.alpha})`
            : `rgba(104, 134, 160, ${r.alpha})`;
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.ellipse(r.x, r.y, r.radius, r.radius * 0.38, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
        return;
      }

      if (theme === 'autumn') {
        const palette = isDark ? AUTUMN_LEAVES_DARK : AUTUMN_LEAVES_LIGHT;
        for (const p of particles) {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          // 3D tumbling illusion via gentle horizontal scale oscillation
          const tumble = 0.42 + Math.abs(Math.cos(p.tumblePhase)) * 0.58;
          ctx.scale(tumble, 1);
          ctx.globalAlpha = p.opacity;

          const color = palette[p.colorIndex % palette.length];
          ctx.fillStyle = color;
          drawLeafPath(ctx, p.size, p.variant);
          ctx.fill();

          // Delicate central midrib vein for botanical warmth
          ctx.strokeStyle = isDark ? 'rgba(255,244,224,0.28)' : 'rgba(92,52,24,0.22)';
          ctx.lineWidth = Math.max(0.6, p.size * 0.06);
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.65);
          ctx.lineTo(0, p.size * 0.85);
          ctx.stroke();

          ctx.restore();
        }
        return;
      }

      // Spring: floating petals, tiny leaves/buds, and warm botanical light motes
      const palette = isDark ? SPRING_PETALS_DARK : SPRING_PETALS_LIGHT;
      for (const p of particles) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.globalAlpha = p.opacity;

        if (p.variant === 2) {
          // Soft botanical sunlight mote
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, p.size * 2.2);
          g.addColorStop(0, isDark ? 'rgba(250, 238, 195, 0.92)' : 'rgba(248, 224, 152, 0.88)');
          g.addColorStop(0.55, isDark ? 'rgba(186, 214, 178, 0.32)' : 'rgba(198, 222, 184, 0.3)');
          g.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 2.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.variant === 1) {
          // Small soft spring leaf / bud
          ctx.rotate(p.rotation);
          const tumble = 0.55 + Math.abs(Math.cos(p.tumblePhase)) * 0.45;
          ctx.scale(tumble, 1);
          ctx.fillStyle = palette[p.colorIndex % palette.length];
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.quadraticCurveTo(p.size * 0.72, -p.size * 0.2, 0, p.size);
          ctx.quadraticCurveTo(-p.size * 0.72, -p.size * 0.2, 0, -p.size);
          ctx.closePath();
          ctx.fill();
        } else {
          // Rounded garden blossom petal
          ctx.rotate(p.rotation);
          const tumble = 0.48 + Math.abs(Math.cos(p.tumblePhase)) * 0.52;
          ctx.scale(tumble, 1);
          ctx.fillStyle = palette[p.colorIndex % palette.length];
          ctx.beginPath();
          ctx.moveTo(0, p.size * 0.85);
          ctx.bezierCurveTo(p.size * 0.9, p.size * 0.25, p.size * 0.78, -p.size * 0.92, 0, -p.size * 0.72);
          ctx.bezierCurveTo(-p.size * 0.78, -p.size * 0.92, -p.size * 0.9, p.size * 0.25, 0, p.size * 0.85);
          ctx.closePath();
          ctx.fill();
        }

        ctx.restore();
      }
    };

    const step = (dt: number) => {
      elapsed += dt;

      if (theme === 'rain') {
        rippleTimer += dt;
        const spawnEvery = intensity === 'rich' ? 0.26 : 0.58;
        if (rippleTimer >= spawnEvery && ripples.length < 10) {
          rippleTimer = 0;
          ripples.push({
            x: Math.random() * width,
            y: height * (0.18 + Math.random() * 0.76),
            radius: 3,
            maxRadius: 16 + Math.random() * 18,
            alpha: isDark ? 0.22 : 0.16,
          });
        }
        ripples = ripples.filter((r) => {
          r.radius += dt * 36;
          r.alpha -= dt * 0.28;
          return r.alpha > 0.01 && r.radius < r.maxRadius;
        });
      }

      for (const p of particles) {
        if (theme === 'snow') {
          p.y += p.speedY * dt;
          p.x += (p.speedX + Math.sin(elapsed * 0.75 + p.driftPhase) * p.driftAmp * 0.55) * dt;
          if (p.y > height + 20) {
            Object.assign(p, createParticle('snow', width, height, false));
          } else if (p.x < -40) {
            p.x = width + 30;
          } else if (p.x > width + 40) {
            p.x = -30;
          }
        } else if (theme === 'rain') {
          p.y += p.speedY * dt;
          p.x += p.speedX * dt;
          if (p.y > height + 40 || p.x < -80) {
            p.y = -40 - Math.random() * 90;
            p.x = Math.random() * (width + 260) - 20;
          }
        } else if (theme === 'autumn') {
          p.y += p.speedY * dt;
          p.x += (p.speedX + Math.sin(elapsed * 0.65 + p.driftPhase) * p.driftAmp * 0.7) * dt;
          p.rotation += p.rotSpeed * dt;
          p.tumblePhase += p.tumbleSpeed * dt;
          if (p.y > height + 36) {
            Object.assign(p, createParticle('autumn', width, height, false));
          } else if (p.x > width + 48) {
            p.x = -40;
          } else if (p.x < -48) {
            p.x = width + 40;
          }
        } else {
          p.y += p.speedY * dt;
          p.x += (p.speedX + Math.sin(elapsed * 0.6 + p.driftPhase) * p.driftAmp * 0.45) * dt;
          p.rotation += p.rotSpeed * dt;
          p.tumblePhase += p.tumbleSpeed * dt;

          if (p.variant === 2) {
            if (p.y < -30) {
              Object.assign(p, createParticle('spring', width, height, false));
            }
          } else if (p.y > height + 30) {
            Object.assign(p, createParticle('spring', width, height, false));
          }
          if (p.x > width + 40) p.x = -30;
          if (p.x < -40) p.x = width + 30;
        }
      }
    };

    const tick = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      step(dt);
      drawFrame();
      rafId = window.requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (effectiveReduced) {
        drawFrame();
        return;
      }
      if (!rafId && !document.hidden) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else {
        startLoop();
      }
    };

    let resizeTimer: number | null = null;
    const handleResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        setupSize();
        drawFrame();
      }, 150);
    };

    setupSize();
    drawFrame();
    startLoop();

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hydrated, theme, intensity, effectiveReduced, isDark]);

  if (!hydrated || intensity === 'off') return null;

  // Low-glare atmospheric tint tailored to light & dark surfaces
  const tintStyle: React.CSSProperties =
    theme === 'snow'
      ? {
          background: isDark
            ? 'radial-gradient(ellipse at 50% 0%, rgba(164, 196, 232, 0.14), transparent 62%), linear-gradient(to bottom, rgba(38, 56, 82, 0.24), transparent 55%)'
            : 'radial-gradient(ellipse at 50% 0%, rgba(212, 230, 248, 0.34), transparent 65%), linear-gradient(to bottom, rgba(226, 238, 249, 0.22), transparent 60%)',
        }
      : theme === 'rain'
      ? {
          background: isDark
            ? 'linear-gradient(155deg, rgba(28, 44, 60, 0.42) 0%, rgba(22, 30, 38, 0.22) 60%, rgba(18, 24, 30, 0.12) 100%)'
            : 'linear-gradient(155deg, rgba(162, 182, 198, 0.24) 0%, rgba(196, 208, 218, 0.14) 58%, transparent 100%)',
        }
      : theme === 'autumn'
      ? {
          background: isDark
            ? 'radial-gradient(ellipse at 85% 0%, rgba(198, 118, 58, 0.16), transparent 58%), radial-gradient(ellipse at 10% 100%, rgba(168, 92, 48, 0.1), transparent 52%)'
            : 'radial-gradient(ellipse at 85% 0%, rgba(236, 186, 128, 0.22), transparent 60%), radial-gradient(ellipse at 12% 100%, rgba(222, 168, 118, 0.16), transparent 56%)',
        }
      : {
          background: isDark
            ? 'radial-gradient(ellipse at 18% 0%, rgba(132, 174, 142, 0.13), transparent 56%), radial-gradient(ellipse at 88% 96%, rgba(224, 176, 186, 0.08), transparent 50%)'
            : 'radial-gradient(ellipse at 18% 0%, rgba(210, 230, 204, 0.28), transparent 58%), radial-gradient(ellipse at 88% 96%, rgba(244, 216, 220, 0.22), transparent 54%)',
        };

  return (
    <>
      {/* Layer 1: Soft low-glare background atmosphere & corner accents behind cards */}
      <div
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden no-print"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={tintStyle}
        />

        {/* Subtle glass shimmer band during Rain */}
        {theme === 'rain' && (
          <div
            className="absolute inset-x-0 top-0 h-44 opacity-35"
            style={{
              background: isDark
                ? 'linear-gradient(125deg, transparent 20%, rgba(190, 218, 240, 0.12) 48%, transparent 72%)'
                : 'linear-gradient(125deg, transparent 20%, rgba(255, 255, 255, 0.34) 48%, transparent 72%)',
            }}
          />
        )}

        {/* Fresh garden/meadow corner accents for Spring */}
        {theme === 'spring' && <SpringBotanicalAccents isDark={isDark} />}
      </div>

      {/* Layer 2: Full-screen GPU particle overlay drifting ABOVE cards (never blocking clicks or modals) */}
      <div
        className="fixed inset-0 z-[25] pointer-events-none overflow-hidden no-print"
        aria-hidden="true"
      >
        {/* Optional delicate warm holiday / string lights along top edge for Snow */}
        {theme === 'snow' && stringLights && (
          <SnowStringLights reduceMotion={effectiveReduced} isDark={isDark} />
        )}

        <canvas
          ref={canvasRef}
          className="absolute inset-0 block w-full h-full"
          style={{
            opacity: intensity === 'subtle' ? 0.68 : 0.88,
            transition: 'opacity 420ms ease',
          }}
        />
      </div>
    </>
  );
}
