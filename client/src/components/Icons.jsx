import React from 'react';

const PATHS = {
  tv: 'M2 7h20v12H2zM8 3l4 4 4-4',
  channels: 'M4 6h16v12H4zM8 10h2M14 10h2M8 14h8',
  vod: 'M4 4h16v16H4zM10 9l5 3-5 3z',
  devices: 'M3 5h11v9H3zM16 9h5v9h-5z',
  support: 'M21 12a9 9 0 1 0-3.5 7.1L21 20l-.9-3.4A9 9 0 0 0 21 12z',
  uptime: 'M3 12h4l3 8 4-16 3 8h4',
  samsung: 'M3 8h18v8H3zM7 12h2M13 10v4M17 10h2',
  lg: 'M6 4v16h12M9 8h6v8H9z',
  androidtv: 'M4 6h16v10H4zM9 20h6',
  firetv: 'M12 3c4 0 7 2.5 7 6 0 4-3 6-7 6s-7-2-7-6c0-3.5 3-6 7-6zM12 9v6',
  phone: 'M8 2h8v20H8zM11 18h2',
  tablet: 'M5 3h14v18H5zM11 18h2',
  pc: 'M3 5h18v11H3zM8 20h8M12 16v4',
  check: 'M20 6L9 17l-5-5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  whatsapp: 'M20.5 3.5A10 10 0 0 0 3.9 16.2L3 21l4.9-.9A10 10 0 1 0 20.5 3.5zM8.5 7.8c.3 0 .5.2.7.6l.9 1.9c.1.3 0 .5-.2.7l-.6.6c-.2.2-.2.4-.1.6.6 1.1 1.6 2 2.7 2.6.3.1.5.1.7-.1l.6-.6c.2-.2.4-.3.7-.2l1.9.9c.4.2.6.4.6.7 0 1-.8 1.9-1.9 2-3 .3-7.6-4-7.9-7.1 0-1.1.8-2 1.9-2z',
  menu: 'M3 6h18M3 12h18M3 18h18',
  close: 'M18 6L6 18M6 6l12 12',
  star: 'M12 3l2.9 5.9 6.5.9-4.7 4.6 1.1 6.5L12 17.8 6.2 20.9l1.1-6.5L2.6 9.8l6.5-.9z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  download: 'M12 3v12M7 11l5 5 5-5M4 21h16',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  dashboard: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z',
  orders: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-3.9 3.1-7 7-7s7 3.1 7 7M17 4a4 4 0 0 1 0 8M22 21c0-3-1.8-5.5-4.5-6.5',
  tag: 'M3 12V4h8l10 10-8 8zM7 7h.01',
  settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2 2 2 0 1 1-4 0 1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15a2 2 0 1 1 0-4 1.7 1.7 0 0 0 1.4-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 4.6a2 2 0 1 1 4 0 1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 11a2 2 0 1 1 0 4z',
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4l10-10-4-4L4 16zM14 6l4 4',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  chevron: 'M6 9l6 6 6-6',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c2.5 2.4 4 5.6 4 9s-1.5 6.6-4 9c-2.5-2.4-4-5.6-4-9s1.5-6.6 4-9z',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4',
  bank: 'M3 21h18M4 10h16M12 3l8 5H4zM7 10v8M12 10v8M17 10v8',
  card: 'M3 6h18v12H3zM3 10h18',
  wallet: 'M3 7h18v12H3zM3 7l3-3h12l3 3M16 13h2',
  sparkles: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z',
  copy: 'M9 9h11v11H9zM4 15V4h11',
  eye: 'M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
};

export function Icon({ name, size = 20, className = '', strokeWidth = 1.7 }) {
  const path = PATHS[name] || PATHS.sparkles;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={path} />
    </svg>
  );
}
