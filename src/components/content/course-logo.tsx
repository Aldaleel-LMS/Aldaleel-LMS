import { courseBadge, courseLogoUrl, type CourseBadge } from "@/lib/catalog/course-logos";
import { courseLogoLookup, type CourseRef } from "@/lib/catalog/course-logo-lookup";

const TONES: Record<CourseBadge["tone"], string> = {
  brand: "bg-brand text-white",
  teal: "bg-[#0B6466] text-white",
  gold: "bg-gold-light text-gold-text ring-1 ring-gold/40",
  "brand-2": "bg-brand-2 text-white",
  deep: "bg-brand-deep text-white",
};

const SIZES = {
  xs: "size-7 rounded-md text-[0.55rem]",
  sm: "size-10 rounded-lg text-[0.65rem]",
  md: "size-16 rounded-xl text-sm",
  lg: "size-24 rounded-2xl text-lg",
} as const;

type Size = keyof typeof SIZES;

/** The logo itself, from known values (no lookup). Decorative: the course name sits beside it. */
export function CourseLogoMark({
  slug,
  logoPath,
  size = "md",
  className = "",
}: {
  slug?: string | null;
  logoPath?: string | null;
  size?: Size;
  className?: string;
}) {
  const src = courseLogoUrl(logoPath);
  const box = `${SIZES[size]} shrink-0 ${className}`;
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer
      <img
        src={src}
        alt=""
        loading="lazy"
        className={`${box} border border-line bg-white object-contain p-0.5`}
      />
    );
  }
  const badge = courseBadge(slug);
  return (
    <span
      aria-hidden="true"
      dir="ltr"
      className={`${box} flex items-center justify-center font-latin font-bold tracking-wide ${TONES[badge.tone]}`}
    >
      {badge.mark}
    </span>
  );
}

/**
 * A course's logo anywhere on the site: give whatever the page knows (id, slug
 * or title) and it finds the uploaded logo, or shows the course's badge.
 */
export async function CourseLogo({
  id,
  slug,
  title,
  logoPath,
  size = "md",
  className = "",
}: CourseRef & { logoPath?: string | null; size?: Size; className?: string }) {
  const found = logoPath === undefined ? (await courseLogoLookup()).find({ id, slug, title }) : undefined;
  return (
    <CourseLogoMark
      slug={slug ?? found?.slug}
      logoPath={logoPath === undefined ? found?.logo_path : logoPath}
      size={size}
      className={className}
    />
  );
}

/** A course name with its logo in front, for lists and table cells. */
export function CourseName({
  id,
  slug,
  title,
  size = "xs",
  children,
  className = "",
}: CourseRef & { size?: Size; children?: React.ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <CourseLogo id={id} slug={slug} title={title} size={size} />
      <span className="min-w-0">{children ?? title}</span>
    </span>
  );
}
