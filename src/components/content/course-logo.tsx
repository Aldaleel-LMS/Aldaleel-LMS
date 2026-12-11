import { courseLogoUrl, officialCourseLogoUrl } from "@/lib/catalog/course-logos";
import { courseLogoLookup, type CourseRef } from "@/lib/catalog/course-logo-lookup";

const SIZES = {
  xs: "size-7 rounded-md",
  sm: "size-10 rounded-lg",
  md: "size-16 rounded-xl",
  lg: "size-24 rounded-2xl",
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
  const src = courseLogoUrl(logoPath) ?? officialCourseLogoUrl(slug);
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
  // No official logo uploaded yet: a neutral tile with the company's own mark,
  // never a made-up course emblem (the owner wants official marks only).
  return (
    <span
      aria-hidden="true"
      className={`${box} flex items-center justify-center border border-line bg-brand-light`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer */}
      <img
        src={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}/brand/logo-mark.png`}
        alt=""
        className="h-1/2 w-auto opacity-60"
      />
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
