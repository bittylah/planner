'use client';

import React from 'react';
import type { HabitIconKey, MoodType } from '@/lib/types';

export function HabitPlantIllustration({
  icon,
  completed,
  className = 'w-12 h-14',
}: {
  icon: HabitIconKey;
  completed?: boolean;
  className?: string;
}) {
  const stem = completed ? '#5B7A62' : '#7D8B7E';

  switch (icon) {
    case 'water':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V30" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 50C20 48 16 40 16 33C24 33 28 40 30 50Z" fill="#7DA4C4" />
          <path d="M30 46C39 44 44 37 44 30C36 30 31 36 30 46Z" fill="#9CBBD4" />
          <path d="M30 10C30 10 42 23 42 30C42 36.6 36.6 42 30 42C23.4 42 18 36.6 18 30C18 23 30 10 30 10Z" fill="#6E99BC" opacity={completed ? 1 : 0.72} />
          <path d="M25 28C25 24 27 20 29 17" stroke="#E8F2F9" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
        </svg>
      );
    case 'workout':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V28" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 52C19 50 14 42 14 35C22 35 28 42 30 52Z" fill="#C4897D" opacity="0.8" />
          <path d="M30 48C41 46 46 39 46 32C38 32 32 39 30 48Z" fill="#A96E62" opacity="0.85" />
          <path d="M18 28C18 18 30 11 30 11C30 11 42 18 42 28C42 34 36.5 38 30 38C23.5 38 18 34 18 28Z" fill="#CF8D80" />
          <circle cx="30" cy="24" r="5" fill="#F2CFC7" />
        </svg>
      );
    case 'sleep':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V30" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 54C21 51 17 44 17 37C24 37 28 44 30 54Z" fill="#8C80AD" opacity="0.7" />
          <ellipse cx="30" cy="18" rx="4.5" ry="6" fill="#7D6FA3" />
          <ellipse cx="22" cy="23" rx="4" ry="5.5" transform="rotate(-25 22 23)" fill="#9E92C2" />
          <ellipse cx="38" cy="23" rx="4" ry="5.5" transform="rotate(25 38 23)" fill="#9E92C2" />
          <ellipse cx="25" cy="30" rx="3.5" ry="5" transform="rotate(-15 25 30)" fill="#B8AFD6" />
          <ellipse cx="35" cy="30" rx="3.5" ry="5" transform="rotate(15 35 30)" fill="#B8AFD6" />
        </svg>
      );
    case 'meditation':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V34" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 52C17 50 11 40 12 31C22 32 28 41 30 52Z" fill="#7CA084" />
          <path d="M30 52C43 50 49 40 48 31C38 32 32 41 30 52Z" fill="#92B499" />
          <path d="M30 14C36 20 38 28 30 35C22 28 24 20 30 14Z" fill="#5D8266" />
          <path d="M18 24C24 24 28 29 30 35C23 35 17 31 18 24Z" fill="#82A88B" />
          <path d="M42 24C36 24 32 29 30 35C37 35 43 31 42 24Z" fill="#A5C3AA" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V34" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 50C20 49 16 42 16 36C23 36 28 42 30 50Z" fill="#BA885F" opacity="0.7" />
          <path d="M30 38C22 34 15 34 10 37V18C15 15 22 15 30 19V38Z" fill="#D49A6E" />
          <path d="M30 38C38 34 45 34 50 37V18C45 15 38 15 30 19V38Z" fill="#E3B38D" />
          <path d="M30 19V38" stroke="#886B54" strokeWidth="1.5" />
        </svg>
      );
    case 'focus':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V34" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="30" cy="24" r="14" fill="#6F8DA6" opacity="0.88" />
          <circle cx="30" cy="24" r="9" fill="#DCE7F0" opacity="0.8" />
          <circle cx="30" cy="24" r="4" fill="#4E6B82" />
          <path d="M30 52C21 49 16 42 17 36C24 37 29 44 30 52Z" fill="#8EA6BA" />
        </svg>
      );
    case 'skincare-am':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V34" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="30" cy="24" r="11" fill="#E8B27A" />
          <circle cx="30" cy="24" r="6" fill="#F8DEC0" />
          <path d="M30 7V11M30 37V41M13 24H17M43 24H47M18 12L21 15M39 33L42 36M42 12L39 15M21 33L18 36" stroke="#D99A5B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'skincare-pm':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V34" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <circle cx="30" cy="22" r="6" fill="#D9919F" />
          <circle cx="22" cy="26" r="6" fill="#E4ABB6" />
          <circle cx="38" cy="26" r="6" fill="#E4ABB6" />
          <circle cx="25" cy="16" r="5.5" fill="#C97C8D" />
          <circle cx="35" cy="16" r="5.5" fill="#C97C8D" />
          <circle cx="30" cy="22" r="4" fill="#F5DFAB" />
        </svg>
      );
    case 'wallet':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V36" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 48C20 46 15 39 15 32C23 32 28 39 30 48Z" fill="#7D9B83" />
          <path d="M30 42C39 40 44 33 44 26C36 26 31 33 30 42Z" fill="#9BB59F" />
          <circle cx="30" cy="21" r="10" fill="#D4B06A" />
          <circle cx="30" cy="21" r="6.5" fill="#EAD09A" />
        </svg>
      );
    case 'phone':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V32" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 34C22 28 16 20 19 14C23 10 28 13 30 18C32 13 37 10 41 14C44 20 38 28 30 34Z" fill="#CE8D97" />
          <path d="M30 50C21 48 16 42 16 36C23 36 28 42 30 50Z" fill="#9CB39C" />
        </svg>
      );
    case 'steps':
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V28" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 54C19 52 14 46 16 39C23 40 28 46 30 54Z" fill="#C9A860" />
          <path d="M30 42C41 40 46 34 44 27C37 28 32 34 30 42Z" fill="#D7BD80" />
          <path d="M30 32C19 30 15 23 18 16C25 18 29 24 30 32Z" fill="#B9964B" />
          <ellipse cx="30" cy="14" rx="4" ry="7" fill="#E3CE98" />
        </svg>
      );
    case 'journal':
    default:
      return (
        <svg viewBox="0 0 60 72" className={className} fill="none">
          <path d="M30 66V30" stroke={stem} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M30 50C20 48 15 41 15 34C23 34 28 41 30 50Z" fill="#7D9E8E" />
          <path d="M30 44C40 42 45 35 45 28C37 28 32 35 30 44Z" fill="#95B5A5" />
          <path d="M30 12C35 16 37 24 30 30C23 24 25 16 30 12Z" fill="#C7B6DC" />
          <circle cx="30" cy="22" r="4" fill="#F2DFB4" />
        </svg>
      );
  }
}

export function MoodFace({
  mood,
  selected,
  size = 38,
}: {
  mood: MoodType;
  selected?: boolean;
  size?: number;
}) {
  const palette: Record<MoodType, { bg: string; face: string }> = {
    happy: { bg: '#E6CFA0', face: '#5B4D36' },
    calm: { bg: '#CFE0CE', face: '#3D5442' },
    motivated: { bg: '#DCE7F0', face: '#3B546B' },
    tired: { bg: '#DFD9EA', face: '#524966' },
    stressed: { bg: '#EFCFC7', face: '#6E4138' },
    sad: { bg: '#D4DCE3', face: '#465461' },
    grateful: { bg: '#F2DDD1', face: '#6B4C3B' },
  };
  const p = palette[mood];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={`transition-transform duration-150 ${selected ? 'scale-110' : 'opacity-85 hover:opacity-100'}`}
    >
      <circle
        cx="20"
        cy="20"
        r="17"
        fill={p.bg}
        stroke={selected ? '#49463F' : 'transparent'}
        strokeWidth="2"
      />
      {/* Eyes */}
      {mood === 'happy' || mood === 'grateful' ? (
        <>
          <path d="M12 17C13 15 15 15 16 17" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
          <path d="M24 17C25 15 27 15 28 17" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
        </>
      ) : mood === 'tired' ? (
        <>
          <path d="M12 17H16" stroke={p.face} strokeWidth="2" strokeLinecap="round" />
          <path d="M24 17H28" stroke={p.face} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <circle cx="14.5" cy="17" r="1.8" fill={p.face} />
          <circle cx="25.5" cy="17" r="1.8" fill={p.face} />
        </>
      )}
      {/* Mouth */}
      {mood === 'happy' && (
        <path d="M13 23.5C15 27.5 25 27.5 27 23.5" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
      )}
      {mood === 'calm' && (
        <path d="M14.5 24C16.5 26 23.5 26 25.5 24" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
      )}
      {mood === 'motivated' && (
        <path d="M13 23C16 26.5 24 26.5 27 23" stroke={p.face} strokeWidth="2.2" strokeLinecap="round" fill="none" />
      )}
      {mood === 'grateful' && (
        <>
          <path d="M14 23.5C16.5 26.5 23.5 26.5 26 23.5" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
          <circle cx="11.5" cy="21" r="2.2" fill="#DE9D91" opacity="0.65" />
          <circle cx="28.5" cy="21" r="2.2" fill="#DE9D91" opacity="0.65" />
        </>
      )}
      {mood === 'tired' && (
        <path d="M15 25H25" stroke={p.face} strokeWidth="2" strokeLinecap="round" />
      )}
      {mood === 'stressed' && (
        <path d="M13.5 25C15.5 23 17.5 26 19.5 24C21.5 22 23.5 25 26.5 23.5" stroke={p.face} strokeWidth="1.9" strokeLinecap="round" fill="none" />
      )}
      {mood === 'sad' && (
        <path d="M14.5 26.5C16.5 23.5 23.5 23.5 25.5 26.5" stroke={p.face} strokeWidth="2" strokeLinecap="round" fill="none" />
      )}
    </svg>
  );
}
