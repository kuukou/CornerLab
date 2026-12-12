/**
 * Ícones do sistema: traço 1.5, grade de 20px, cantos arredondados.
 * Desenhados aqui para manter um único estilo e zero dependências externas.
 */
import type { SVGProps } from "react";

const paths = {
  sun: (
    <>
      <circle cx="10" cy="10" r="3.25" />
      <path d="M10 2.5v1.5M10 16v1.5M2.5 10H4M16 10h1.5M4.7 4.7l1.06 1.06M14.24 14.24l1.06 1.06M4.7 15.3l1.06-1.06M14.24 5.76l1.06-1.06" />
    </>
  ),
  moon: <path d="M16.5 12.2A6.75 6.75 0 0 1 7.8 3.5a6.75 6.75 0 1 0 8.7 8.7Z" />,
  calendar: (<>
    <rect x="3" y="4.5" width="14" height="12.5" rx="2" />
    <path d="M6.5 2.5v4M13.5 2.5v4M3 8.5h14" />
  </>),
  users: (<>
    <circle cx="8" cy="7.25" r="2.7" />
    <path d="M2.6 16.8v-1.1a5.4 5.4 0 0 1 10.8 0v1.1M13.6 5.1a2.5 2.5 0 0 1 0 4.6M15.5 12.7a4.5 4.5 0 0 1 1.9 3.7" />
  </>),
  chart: <path d="M3 17h14M5.5 13.5v2M10 9v6.5M14.5 4.5v11" />,
  star: <path d="m10 2.5 2.35 4.75 5.25.76-3.8 3.7.9 5.22L10 14.46l-4.7 2.47.9-5.22-3.8-3.7 5.25-.76L10 2.5Z" />,
  book: (<>
    <path d="M10 5.4C7.8 4 5.2 3.9 3 4.4v11c2.3-.5 4.9-.3 7 1.3 2.1-1.6 4.7-1.8 7-1.3v-11C14.8 3.9 12.2 4 10 5.4ZM10 5.4v11.3" />
  </>),
  user: (<>
    <circle cx="10" cy="6.6" r="3" />
    <path d="M3.6 17v-.9a6.4 6.4 0 0 1 12.8 0v.9" />
  </>),
  menu: <path d="M3.5 6h13M3.5 10h13M3.5 14h13" />,
  close: <path d="M5 5l10 10M15 5L5 15" />,
  info: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M10 9v4.5M10 6.6v.1" />
    </>
  ),
  radio: (<><circle cx="10" cy="10" r="2" /><path d="M6.5 6.5a5 5 0 0 0 0 7M13.5 6.5a5 5 0 0 1 0 7M4 4a8.5 8.5 0 0 0 0 12M16 4a8.5 8.5 0 0 1 0 12" /></>),
  search: (
    <>
      <circle cx="9" cy="9" r="5.25" />
      <path d="M13 13l3.5 3.5" />
    </>
  ),
  arrowLeft: <path d="M9 4L3 10l6 6M3 10h14" />,
  chevronRight: <path d="M8 5l5 5-5 5" />,
  chevronDown: <path d="M5 8l5 5 5-5" />,
  swap: <path d="M6 4L3 7l3 3M3 7h11M14 10l3 3-3 3M17 13H6" />,
  belt: (
    <>
      <rect x="2.5" y="7.5" width="15" height="5" rx="1" />
      <rect x="7.5" y="6" width="5" height="8" rx="1.5" />
    </>
  ),
  database: (
    <>
      <ellipse cx="10" cy="5.5" rx="6" ry="2.5" />
      <path d="M4 5.5v9c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-9M4 10c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 20, ...rest }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...rest}
    >
      {paths[name]}
    </svg>
  );
}
