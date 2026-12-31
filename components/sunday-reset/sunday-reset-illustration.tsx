'use client';

import React from 'react';

export function SundayResetIllustration({
  closed = false,
  className = 'w-44 h-32',
}: {
  closed?: boolean;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 220 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Soft warm horizon wash */}
      <ellipse
        cx="110"
        cy="98"
        rx="88"
        ry="30"
        fill={closed ? '#DCE8D9' : '#F5E3D4'}
        fillOpacity={closed ? '0.65' : '0.7'}
      />

      {/* Rising morning sun / moon arc */}
      <path
        d="M66 96 A44 44 0 0 1 154 96"
        fill={closed ? '#E6CFA0' : '#F0C999'}
        fillOpacity="0.65"
      />
      <path
        d="M78 96 A32 32 0 0 1 142 96"
        fill={closed ? '#F4E6C3' : '#FBE0B8'}
        fillOpacity="0.85"
      />

      {/* Gentle horizon line */}
      <path
        d="M24 96 H196"
        stroke="#886B54"
        strokeOpacity="0.28"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Soft botanical sprigs flanking the cup */}
      <path
        d="M58 96 C54 78 46 66 36 58"
        stroke="#6B8C74"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M49 77 C41 75 37 69 37 62 C44 62 49 68 49 77 Z"
        fill="#95B59C"
      />
      <path
        d="M53 84 C61 81 66 74 66 67 C58 68 54 75 53 84 Z"
        fill="#789783"
      />

      <path
        d="M164 96 C168 80 176 68 186 61"
        stroke="#6B8C74"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
      <path
        d="M172 78 C180 76 184 70 184 63 C177 63 172 69 172 78 Z"
        fill="#95B59C"
      />
      <path
        d="M168 86 C160 83 155 76 155 69 C163 70 167 77 168 86 Z"
        fill="#B8CBB9"
      />

      {/* Open linen journal */}
      <path
        d="M72 104 L110 112 L148 104 L144 92 L110 99 L76 92 Z"
        fill="#FFFEFA"
        stroke="#886B54"
        strokeOpacity="0.32"
        strokeWidth="1.25"
        strokeLinejoin="round"
      />
      <path d="M110 99 V112" stroke="#886B54" strokeOpacity="0.28" strokeWidth="1.25" />

      {/* Warm ceramic teacup resting gently */}
      <path
        d="M92 73 H128 V86 C128 93 121 97 110 97 C99 97 92 93 92 86 V73 Z"
        fill="#F1DCD7"
        stroke="#886B54"
        strokeOpacity="0.38"
        strokeWidth="1.4"
      />
      <path
        d="M128 77 H133 C137 77 139 80 139 83.5 C139 87 137 90 133 90 H127.5"
        stroke="#886B54"
        strokeOpacity="0.38"
        strokeWidth="1.5"
        strokeLinecap="round"
      />

      {/* Soft rising steam wisps */}
      <path
        d="M102 66 C99 60 105 55 102 48"
        stroke="#886B54"
        strokeOpacity="0.28"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M111 64 C114 57 108 51 112 43"
        stroke="#886B54"
        strokeOpacity="0.24"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <path
        d="M120 66 C118 60 123 55 120 49"
        stroke="#886B54"
        strokeOpacity="0.2"
        strokeWidth="1.4"
        strokeLinecap="round"
      />

      {/* Gentle bloom checkmark seal when week is closed */}
      {closed && (
        <g>
          <circle cx="152" cy="40" r="14" fill="#789783" />
          <path
            d="M146.5 40.5 L150.5 44.5 L158 36"
            stroke="#FFFEFA"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}
    </svg>
  );
}
