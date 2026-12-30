/** Line icons in the style of the company website. */
const PATHS = {
  play: "M5 4h14v12H5zM9 20h6M12 16v4M10.5 7.5v5l4-2.5z",
  video: "M3 6h12v12H3zM15 10l6-3v10l-6-3",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  pencil: "M4 20l1-4L16 5l3 3L8 19zM14 7l3 3",
  exam: "M6 4h12v17H6zM9 2.5h6v3H9zM9 11l1.5 1.5L13 10M9 16h6",
  people: "M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3.5 2.5-6 6-6s6 2.5 6 6M16 5.5a3 3 0 0 1 0 5.5M18 14.5c2 .8 3 2.9 3 5.5",
  certificate: "M4 4h16v11H4zM8 8h8M8 11h4M14 15v6l2-1.5L18 21v-6",
  dashboard: "M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z",
  book: "M4 5c3-1 6-.5 8 1 2-1.5 5-2 8-1v14c-3-1-6-.5-8 1-2-1.5-5-2-8-1zM12 6v14",
  wallet: "M4 7h16v12H4zM4 7l11-3v3M15 13h2",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-7 8-7s8 3 8 7",
  target: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  route: "M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM8 18h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4",
  star: "M12 4l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z",
  logout: "M14 4H5v16h9M10 12h10M17 8.5l3.5 3.5-3.5 3.5",
  tools: "M14.5 6a4 4 0 0 1 5-3l-2.5 2.5.5 2 2 .5L22 5.5a4 4 0 0 1-5.5 4.5L8 18.5a2 2 0 0 1-3-3L13.5 7",
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

/** The icon in a filled square, as on the company website's cards. */
export function IconTile({ name }: { name: IconName }) {
  return (
    <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
      <Icon name={name} className="size-6" />
    </span>
  );
}
