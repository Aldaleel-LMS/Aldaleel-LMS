import { courseLogo, courseLogoSrc, type CourseLogo as Logo } from "@/lib/catalog/course-logos";

const TONES: Record<Logo["tone"], string> = {
  brand: "bg-brand text-white",
  teal: "bg-teal text-white",
  gold: "bg-gold-light text-gold-text ring-1 ring-gold/40",
  "brand-2": "bg-brand-2 text-white",
  deep: "bg-brand-deep text-white",
};

/** A course's logo: its image when one is set, otherwise a text badge. Decorative (the name sits beside it). */
export function CourseLogo({ slug, className = "size-16" }: { slug: string; className?: string }) {
  const logo = courseLogo(slug);
  const src = courseLogoSrc(logo);
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element -- static export, no image optimizer
    return <img src={src} alt="" className={`${className} shrink-0 rounded-xl bg-white object-contain`} />;
  }
  return (
    <span
      aria-hidden="true"
      dir="ltr"
      className={`${className} flex shrink-0 items-center justify-center rounded-xl font-latin text-sm font-bold tracking-wide ${TONES[logo.tone]}`}
    >
      {logo.mark}
    </span>
  );
}
