import type { ReactNode } from 'react';

export type IconName =
  | 'request'
  | 'folder'
  | 'auth'
  | 'rename'
  | 'delete'
  | 'settings'
  | 'environments'
  | 'close'
  | 'send'
  | 'more'
  | 'chevronRight'
  | 'chevronDown'
  | 'add'
  | 'clone';

const icons: Record<IconName, ReactNode> = {
  request: (
    <>
      <path d="M4 1.75h4.5L12 5.25v9H4z" />
      <path d="M8 2v3.5h4M8 8v4M6 10h4" />
    </>
  ),
  folder: <path d="M1.75 4.25h4l1.5 1.5h7v8.5h-12.5z" />,
  auth: (
    <>
      <circle cx="5" cy="8" r="3" />
      <path d="M8 8h6M11.5 8v2M14 8v1.5" />
    </>
  ),
  rename: <path d="m3 11.75-.5 2.5 2.5-.5L13.5 5.25l-2-2zM10.5 4.25l2 2" />,
  delete: (
    <>
      <path d="M2.5 4h11M6.5 2h3l1 2h-5zM4 4l.75 10h6.5L12 4M6.5 6.5v5M9.5 6.5v5" />
    </>
  ),
  settings: (
    <>
      <circle cx="8" cy="8" r="2.25" />
      <circle cx="8" cy="8" r="4.75" />
      <path d="M8 1.5v1.75M8 12.75v1.75M1.5 8h1.75M12.75 8h1.75M3.4 3.4l1.25 1.25M11.35 11.35l1.25 1.25M12.6 3.4l-1.25 1.25M4.65 11.35 3.4 12.6" />
    </>
  ),
  environments: (
    <>
      <path d="m8 2 6 3-6 3-6-3z" />
      <path d="m2 8 6 3 6-3M2 11l6 3 6-3" />
    </>
  ),
  close: <path d="m4 4 8 8M12 4l-8 8" />,
  send: <path d="m4 12 8-8M5 4h7v7" />,
  more: (
    <>
      <circle cx="4" cy="8" r=".8" />
      <circle cx="8" cy="8" r=".8" />
      <circle cx="12" cy="8" r=".8" />
    </>
  ),
  chevronRight: <path d="m6 3 5 5-5 5" />,
  chevronDown: <path d="m3 6 5 5 5-5" />,
  add: <path d="M8 2v12M2 8h12" />,
  clone: (
    <>
      <rect x="5" y="5" width="9" height="9" rx="2" />
      <path d="M11 3V2H3C2.5 2 2 2.5 2 3v8c0 .5.5 1 1 1h1M8 8h3M9.5 6.5V9.5" />
    </>
  ),
};

export function Icon({
  name,
  size = 16,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      className={className}
      data-icon={name}
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}
