import React from 'react';
import { PersonalityResult, SectionId } from '../types/quiz';

export function AppBrandLogo({ className = 'w-10 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="brandGrad" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="55%" stopColor="#0EA5E9" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#brandGrad)" />
      {/* 8-point geometric Arabesque star motif */}
      <path
        d="M32 13L36.8 23.2L47 21L41.8 30.8L51 36L40.2 39.4L42 50L32 44.2L22 50L23.8 39.4L13 36L22.2 30.8L17 21L27.2 23.2L32 13Z"
        fill="white"
        fillOpacity="0.2"
      />
      <path
        d="M32 18C24.268 18 18 24.268 18 32C18 39.732 24.268 46 32 46C39.732 46 46 39.732 46 32"
        stroke="white"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <path
        d="M27.5 29.5C27.5 26.8 29.6 25 32.2 25C34.9 25 36.8 26.7 36.8 29C36.8 31.2 35 32.1 33.2 33.1C32.2 33.7 31.8 34.4 31.8 35.8"
        stroke="white"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <circle cx="32" cy="40.2" r="2.1" fill="white" />
      <circle cx="46" cy="20" r="3.5" fill="#FDE047" />
    </svg>
  );
}

export function UserAvatarSvg({
  avatarId,
  className = 'w-12 h-12',
}: {
  avatarId: number;
  className?: string;
}) {
  const palettes = [
    { bg: '#4F46E5', accent: '#38BDF8', face: '#FDE68A' },
    { bg: '#059669', accent: '#34D399', face: '#FCD34D' },
    { bg: '#E11D48', accent: '#FB7185', face: '#FDE68A' },
    { bg: '#D97706', accent: '#FBBF24', face: '#FEF3C7' },
    { bg: '#7C3AED', accent: '#C084FC', face: '#FDE68A' },
    { bg: '#0284C7', accent: '#22D3EE', face: '#FEF08A' },
  ];
  const p = palettes[(Math.max(1, avatarId) - 1) % palettes.length];

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="20" fill={p.bg} />
      <circle cx="48" cy="16" r="10" fill={p.accent} fillOpacity="0.35" />
      <circle cx="16" cy="50" r="12" fill="white" fillOpacity="0.1" />
      {avatarId % 3 === 1 && (
        <>
          <circle cx="32" cy="25" r="10" fill="white" />
          <path d="M16 52C16 42.6 23.2 36 32 36C40.8 36 48 42.6 48 52" fill="white" />
          <circle cx="32" cy="25" r="5" fill={p.bg} fillOpacity="0.25" />
        </>
      )}
      {avatarId % 3 === 2 && (
        <>
          <path
            d="M32 14L36.5 23.5L47 25L39.5 32.2L41.2 42.5L32 37.6L22.8 42.5L24.5 32.2L17 25L27.5 23.5L32 14Z"
            fill={p.face}
          />
          <circle cx="32" cy="29" r="4" fill={p.bg} />
        </>
      )}
      {avatarId % 3 === 0 && (
        <>
          <rect x="20" y="18" width="24" height="28" rx="12" fill="white" fillOpacity="0.92" />
          <path d="M25 30L30 35L40 24" stroke={p.bg} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </>
      )}
    </svg>
  );
}

export function SectionIconSvg({
  sectionId,
  className = 'w-8 h-8',
}: {
  sectionId: SectionId;
  className?: string;
}) {
  switch (sectionId) {
    case 'daily':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="7.5" stroke="currentColor" strokeWidth="2.4" />
          <path
            d="M18 4.5V7.5M18 28.5V31.5M4.5 18H7.5M28.5 18H31.5M8.45 8.45L10.6 10.6M25.4 25.4L27.55 27.55M27.55 8.45L25.4 10.6M10.6 25.4L8.45 27.55"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'dialects':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M7 9.5C7 7.84 8.34 6.5 10 6.5H26C27.66 6.5 29 7.84 29 9.5V21.5C29 23.16 27.66 24.5 26 24.5H15L9 29.5V24.5H10C8.34 24.5 7 23.16 7 21.5V9.5Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="13.5" cy="15.5" r="1.5" fill="currentColor" />
          <circle cx="18" cy="15.5" r="1.5" fill="currentColor" />
          <circle cx="22.5" cy="15.5" r="1.5" fill="currentColor" />
        </svg>
      );
    case 'personality':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M18 5L21.2 13.4L30 14.2L23.3 20L25.3 28.8L18 24.1L10.7 28.8L12.7 20L6 14.2L14.8 13.4L18 5Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
          <circle cx="18" cy="17.5" r="2.5" fill="currentColor" />
        </svg>
      );
    case 'general':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M6.5 8.5C6.5 7.4 7.4 6.5 8.5 6.5H14.5C16.43 6.5 18 8.07 18 10V28.5C18 27.12 16.88 26 15.5 26H8.5C7.4 26 6.5 25.1 6.5 24V8.5Z"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
          <path
            d="M29.5 8.5C29.5 7.4 28.6 6.5 27.5 6.5H21.5C19.57 6.5 18 8.07 18 10V28.5C18 27.12 19.12 26 20.5 26H27.5C28.6 26 29.5 25.1 29.5 24V8.5Z"
            stroke="currentColor"
            strokeWidth="2.3"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'football':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <circle cx="18" cy="18" r="12.5" stroke="currentColor" strokeWidth="2.4" />
          <path
            d="M18 11.8L23.2 15.6L21.2 21.8H14.8L12.8 15.6L18 11.8Z"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          <path
            d="M18 5.5V11.8M29.8 14L23.2 15.6M25.5 28L21.2 21.8M10.5 28L14.8 21.8M6.2 14L12.8 15.6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'speed':
      return (
        <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
          <path
            d="M20.5 4.5L9.5 20H17.5L15.5 31.5L26.5 16H18.5L20.5 4.5Z"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function PersonalityEmblemSvg({
  type,
  color = '#4F46E5',
  className = 'w-16 h-16',
}: {
  type: PersonalityResult['emblemType'];
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="4" width="56" height="56" rx="20" fill={color} fillOpacity="0.14" />
      <rect x="10" y="10" width="44" height="44" rx="15" stroke={color} strokeWidth="2.2" strokeOpacity="0.45" />
      {type === 'compass' && (
        <>
          <circle cx="32" cy="32" r="14" stroke={color} strokeWidth="2.5" />
          <path d="M38 26L34.5 34.5L26 38L29.5 29.5L38 26Z" fill={color} />
        </>
      )}
      {type === 'crown' && (
        <path
          d="M17 41L19 24L27 31L32 21L37 31L45 24L47 41H17Z"
          stroke={color}
          strokeWidth="2.6"
          strokeLinejoin="round"
          fill={color}
          fillOpacity="0.2"
        />
      )}
      {type === 'spark' && (
        <path
          d="M32 16L35.8 28.2L48 32L35.8 35.8L32 48L28.2 35.8L16 32L28.2 28.2L32 16Z"
          fill={color}
        />
      )}
      {type === 'shield' && (
        <path
          d="M32 17L45 22V31.5C45 39.2 39.3 45.3 32 48C24.7 45.3 19 39.2 19 31.5V22L32 17Z"
          stroke={color}
          strokeWidth="2.6"
          fill={color}
          fillOpacity="0.18"
        />
      )}
      {type === 'feather' && (
        <path
          d="M44 20C36 20 24 27 20 43M44 20C44 29 37 39 24 41M20 43L18 46"
          stroke={color}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {type === 'star' && (
        <path
          d="M32 17L36.5 26.2L46.6 27.6L39.3 34.8L41 44.8L32 40L23 44.8L24.7 34.8L17.4 27.6L27.5 26.2L32 17Z"
          fill={color}
          fillOpacity="0.22"
          stroke={color}
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
      )}
      {type === 'sun' && (
        <>
          <circle cx="32" cy="32" r="8" fill={color} />
          <path
            d="M32 17V20M32 44V47M17 32H20M44 32H47M21.4 21.4L23.5 23.5M40.5 40.5L42.6 42.6M42.6 21.4L40.5 23.5M23.5 40.5L21.4 42.6"
            stroke={color}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
        </>
      )}
      {type === 'wave' && (
        <path
          d="M17 27C20 23 24 23 27 27C30 31 34 31 37 27C40 23 44 23 47 27M17 37C20 33 24 33 27 37C30 41 34 41 37 37C40 33 44 33 47 37"
          stroke={color}
          strokeWidth="3"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
