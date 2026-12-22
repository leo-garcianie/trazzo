import type { Illustration } from '@trazzo/contracts';
import type { ReactNode } from 'react';

/** On a canvas of 80 × 76. What changes with the background is a variable. */
export const DRAWINGS: Record<Illustration['key'], ReactNode> = {
  sketch: (
    <>
      <rect x="20" y="13" width="34" height="51" rx="2" fill="#fff" />
      <path
        d="M26 22h20M26 29h22M26 36h12"
        fill="none"
        stroke="#CFCCC2"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M26 54c5-7 8 5 14-2"
        fill="none"
        stroke="#B4532A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M62 20l6 6-22 25-9 3 3-9z" fill="var(--cover-ink)" />
      <path d="M62 20l6 6-3 3-6-6z" fill="#B4532A" />
    </>
  ),
  stamp: (
    <>
      <circle cx="40" cy="17" r="8" fill="var(--cover-ink)" />
      <path d="M35 22h10l3 18H32z" fill="var(--cover-ink)" />
      <rect x="22" y="40" width="36" height="11" rx="2" fill="#B4532A" />
      <rect
        x="25"
        y="51"
        width="30"
        height="4"
        rx="1"
        fill="var(--cover-ink)"
      />
      <path
        d="M24 63c6-6 10 5 16 0s10 5 16 0"
        fill="none"
        stroke="#B4532A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  swatches: (
    <>
      <g transform="rotate(-24 40 62)">
        <rect
          x="31"
          y="12"
          width="18"
          height="54"
          rx="2"
          fill="var(--cover-leaf)"
        />
      </g>
      <rect x="31" y="12" width="18" height="54" rx="2" fill="#D9A441" />
      <g transform="rotate(24 40 62)">
        <rect x="31" y="12" width="18" height="54" rx="2" fill="#B4532A" />
        <rect x="34" y="16" width="12" height="10" rx="1" fill="#fff" />
      </g>
      <circle cx="40" cy="60" r="3" fill="var(--cover-ink)" />
    </>
  ),
  team: (
    <>
      <circle cx="27" cy="33" r="9" fill="#D9A88A" />
      <path
        d="M18 32a9 9 0 0 1 18 0c-6 0-10-2-12-5-1 3-3 5-6 5z"
        fill="var(--cover-ink)"
      />
      <path d="M11 66c0-14 6-21 16-21s16 7 16 21z" fill="#B4532A" />
      <circle cx="54" cy="30" r="9" fill="#8A5638" />
      <path d="M45 28a9 9 0 0 1 18 0z" fill="var(--cover-ink)" />
      <path d="M38 66c0-16 6-24 16-24s16 8 16 24z" fill="var(--cover-leaf)" />
    </>
  ),
  bag: (
    <>
      <path d="M26 20h28l3 46H23z" fill="var(--cover-ink)" />
      <path d="M26 20l3-7h22l3 7z" fill="var(--cover-ink-soft)" />
      <path
        d="M32 42c6-7 9 6 16-2"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  tote: (
    <>
      <path
        d="M31 32v-8a9 9 0 0 1 18 0v8"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M20 29h40l4 37H16z" fill="var(--cover-leaf)" />
      <circle cx="40" cy="47" r="8" fill="#EDEBE4" />
      <path
        d="M36 47c2-3 5 3 8 0"
        fill="none"
        stroke="var(--cover-leaf)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  cup: (
    <>
      <path
        d="M55 40h4a6 6 0 0 1 0 13h-5"
        fill="none"
        stroke="#fff"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M24 35h32v13a15 15 0 0 1-15 15h-2a15 15 0 0 1-15-15z"
        fill="#fff"
      />
      <path d="M24 35h32v5H24z" fill="#B4532A" />
      <rect
        x="20"
        y="64"
        width="40"
        height="3"
        rx="1.5"
        fill="var(--cover-ink)"
      />
      <path
        d="M34 28c-4-5 4-7 0-13M45 28c-4-5 4-7 0-13"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  box: (
    <>
      <path d="M18 32l22-9 22 9v26l-22 9-22-9z" fill="#B4532A" />
      <path d="M40 41l22-9v26l-22 9z" fill="#8F3F1F" />
      <path d="M18 32l22-9 22 9-22 9z" fill="#C9693F" />
      <path d="M29 27.5l22 9v11l-6 2.5V39L23 30z" fill="#EDEBE4" />
    </>
  ),
  phone: (
    <>
      <rect
        x="25"
        y="9"
        width="30"
        height="57"
        rx="5"
        fill="var(--cover-ink)"
      />
      <rect x="28" y="14" width="24" height="47" rx="2" fill="#fff" />
      <rect x="28" y="14" width="24" height="25" rx="0" fill="#EBD3C3" />
      <circle cx="40" cy="27" r="7" fill="#B4532A" />
      <path
        d="M32 46h16M32 52h9"
        fill="none"
        stroke="#CFCCC2"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  megaphone: (
    <>
      <path
        d="M22 33h13l22-14v38L35 44H22a5 5 0 0 1-5-5v-1a5 5 0 0 1 5-5z"
        fill="var(--cover-ink)"
      />
      <path d="M57 19c5 0 7 9 7 19s-2 19-7 19z" fill="#B4532A" />
      <path d="M25 44h9l4 18h-9z" fill="var(--cover-ink-soft)" />
    </>
  ),
  chat: (
    <>
      <path
        d="M16 18h36a4 4 0 0 1 4 4v18a4 4 0 0 1-4 4H30l-9 8v-8h-5a4 4 0 0 1-4-4V22a4 4 0 0 1 4-4z"
        fill="#fff"
      />
      <path
        d="M20 27h26M20 34h17"
        fill="none"
        stroke="#CFCCC2"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M40 48h24a4 4 0 0 1 4 4v8a4 4 0 0 1-4 4h-1v6l-7-6H40a4 4 0 0 1-4-4v-8a4 4 0 0 1 4-4z"
        fill="#B4532A"
      />
      <path
        d="M46 56l4 4 8-8"
        fill="none"
        stroke="#fff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  heart: (
    <>
      <path
        d="M18 14h44a5 5 0 0 1 5 5v30a5 5 0 0 1-5 5H46l-6 9-6-9H18a5 5 0 0 1-5-5V19a5 5 0 0 1 5-5z"
        fill="#fff"
      />
      <path
        d="M40 47C20 35 26 21 34 22c3 0 5 2 6 5 1-3 3-5 6-5 8-1 14 13-6 25z"
        fill="#B4532A"
      />
    </>
  ),
  camera: (
    <>
      <path d="M29 25l4-8h14l4 8z" fill="var(--cover-ink-soft)" />
      <rect
        x="14"
        y="24"
        width="52"
        height="38"
        rx="4"
        fill="var(--cover-ink)"
      />
      <rect
        x="14"
        y="33"
        width="52"
        height="6"
        rx="0"
        fill="var(--cover-leaf)"
      />
      <circle cx="40" cy="43" r="14" fill="#fff" />
      <circle cx="40" cy="43" r="10" fill="#B4532A" />
      <circle cx="37" cy="40" r="3" fill="#EBD3C3" />
      <circle cx="59" cy="29" r="2" fill="#D9A441" />
    </>
  ),
  video: (
    <>
      <rect x="14" y="20" width="52" height="38" rx="3" fill="#fff" />
      <path d="M14 58V47l14-12 14 14 7-6 17 15z" fill="var(--cover-leaf)" />
      <circle cx="54" cy="29" r="4" fill="#D9A441" />
      <circle cx="40" cy="39" r="10" fill="#B4532A" />
      <path d="M37 34l8 5-8 5z" fill="#fff" />
    </>
  ),
  clapperboard: (
    <>
      <rect
        x="16"
        y="34"
        width="48"
        height="30"
        rx="2"
        fill="var(--cover-ink)"
      />
      <path d="M16 31l46-13 2 8-46 13z" fill="var(--cover-ink)" />
      <path d="M25 28.5l7-2 5 7-7 2zM41 24l7-2 5 7-7 2z" fill="#fff" />
      <path d="M35 41l13 8-13 8z" fill="#B4532A" />
    </>
  ),
  ring_light: (
    <>
      <path
        d="M40 44v14M40 54L27 67M40 54l13 13"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="28" r="19" fill="#D9A441" />
      <circle cx="40" cy="28" r="12" fill="#fff" />
      <rect
        x="35"
        y="20"
        width="10"
        height="17"
        rx="2"
        fill="var(--cover-ink)"
      />
      <rect x="37" y="22" width="6" height="12" rx="1" fill="#B4532A" />
    </>
  ),
  cursor: (
    <>
      <rect x="12" y="15" width="56" height="46" rx="3" fill="#fff" />
      <path
        d="M12 25v-7a3 3 0 0 1 3-3h50a3 3 0 0 1 3 3v7z"
        fill="var(--cover-leaf)"
      />
      <circle cx="18" cy="20" r="1.5" fill="#fff" />
      <circle cx="23" cy="20" r="1.5" fill="#fff" />
      <rect x="19" y="32" width="24" height="5" rx="1" fill="#CFCCC2" />
      <rect x="19" y="41" width="17" height="9" rx="2" fill="#B4532A" />
      <path d="M44 36l20 19-9 1 5 9-5 3-5-9-6 6z" fill="var(--cover-ink)" />
    </>
  ),
  article: (
    <>
      <rect x="15" y="15" width="50" height="48" rx="3" fill="#fff" />
      <path
        d="M15 23v-5a3 3 0 0 1 3-3h44a3 3 0 0 1 3 3v5z"
        fill="var(--cover-ink)"
      />
      <circle cx="20" cy="19" r="1.5" fill="#B4532A" />
      <circle cx="25" cy="19" r="1.5" fill="#D9A441" />
      <rect x="20" y="28" width="18" height="18" rx="0" fill="#D5DDD0" />
      <path d="M20 46v-6l6-6 5 6 3-3 4 4v5z" fill="var(--cover-leaf)" />
      <path
        d="M43 31h16M43 37h16M43 43h9M20 53h38"
        fill="none"
        stroke="#CFCCC2"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  mail: (
    <>
      <rect x="17" y="23" width="46" height="34" rx="3" fill="#fff" />
      <path d="M17 25l23 19 23-19v-2H17z" fill="#CFCCC2" />
      <path
        d="M18 25l22 18 22-18"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="44" r="6" fill="#B4532A" />
    </>
  ),
  book: (
    <>
      <path d="M40 24c-8-6-17-7-27-6v41c10-1 19 0 27 6z" fill="#fff" />
      <path d="M40 24c8-6 17-7 27-6v41c-10-1-19 0-27 6z" fill="#CFCCC2" />
      <path
        d="M19 28c5 0 10 1 15 3M19 36c5 0 10 1 15 3M19 44c5 0 10 1 15 3"
        fill="none"
        stroke="#CFCCC2"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d="M50 21l9-2v22l-4.5-4-4.5 5z" fill="#B4532A" />
      <path
        d="M13 61c10-1 19 0 27 6 8-6 17-7 27-6"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  branch: (
    <>
      <path
        d="M40 68C38 50 42 32 40 12"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M39 52c-14 1-18-6-19-14 12-1 18 4 19 14z"
        fill="var(--cover-leaf)"
      />
      <path
        d="M41 42c0-12 6-17 18-17 0 11-6 17-18 17z"
        fill="var(--cover-leaf)"
      />
      <path d="M40 28c-10 0-14-6-14-13 10 0 14 5 14 13z" fill="#7D9676" />
      <circle cx="47" cy="57" r="4" fill="#B4532A" />
    </>
  ),
  landscape: (
    <>
      <circle cx="46" cy="32" r="14" fill="#B4532A" />
      <path
        d="M4 66V56c12-12 24-10 34-2s24 6 38-6v18z"
        fill="var(--cover-leaf)"
      />
      <path d="M4 66v-4c18-7 40-4 72 0v4z" fill="var(--cover-ink)" />
    </>
  ),
  gift: (
    <>
      <rect x="20" y="33" width="40" height="33" rx="1" fill="#B4532A" />
      <rect x="17" y="26" width="46" height="10" rx="1" fill="#C9693F" />
      <rect x="36" y="26" width="8" height="40" rx="0" fill="#EDEBE4" />
      <path
        d="M40 26c-14-1-13-14-6-13 5 1 6 8 6 13 0-5 1-12 6-13 7-1 8 12-6 13"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  balloons: (
    <>
      <path
        d="M28 38c0 14 12 14 12 30M53 36c0 14-13 16-13 32M40 30v38"
        fill="none"
        stroke="var(--cover-ink)"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M28 14c8 0 12 6 12 12s-6 14-12 14-12-8-12-14 4-12 12-12z"
        fill="#B4532A"
      />
      <path
        d="M54 13c8 0 12 6 12 12s-6 14-12 14-12-8-12-14 4-12 12-12z"
        fill="var(--cover-leaf)"
      />
      <path
        d="M41 7c8 0 12 6 12 12s-6 14-12 14-12-8-12-14S33 7 41 7z"
        fill="#D9A441"
      />
    </>
  ),
};
