import Image from "next/image";
import { badgeSrc } from "@/lib/catalog/badges";

/** Renders nothing when there is no badge. Decorative: the code is always shown as text nearby. */
export function CertificationBadge({ code, size = 64 }: { code: string | null | undefined; size?: number }) {
  const src = badgeSrc(code);
  return src ? <Image src={src} alt="" width={size} height={size} className="shrink-0" /> : null;
}
