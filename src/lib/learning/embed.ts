/**
 * Turns a lesson's video reference into an embeddable player URL. Only YouTube,
 * Vimeo and Bunny Stream are embedded; anything else is shown as a plain link,
 * so staff can't place arbitrary pages in an iframe.
 */
export type VideoEmbed = { provider: "youtube" | "vimeo" | "bunny"; src: string };

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

export function toEmbed(ref: string | null | undefined): VideoEmbed | null {
  if (!ref) return null;
  let url: URL;
  try {
    url = new URL(ref.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  const parts = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
    let id: string | null = null;
    if (host === "youtu.be") id = parts[0] ?? null;
    else if (parts[0] === "watch") id = url.searchParams.get("v");
    else if (["embed", "shorts", "live"].includes(parts[0] ?? "")) id = parts[1] ?? null;
    if (!id || !YT_ID.test(id)) return null;
    return { provider: "youtube", src: `https://www.youtube-nocookie.com/embed/${id}?rel=0` };
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = host === "player.vimeo.com" && parts[0] === "video" ? parts[1] : parts[0];
    if (!id || !/^\d{6,12}$/.test(id)) return null;
    // Unlisted videos carry a privacy hash, either as /ID/HASH or ?h=HASH.
    const hash = url.searchParams.get("h") ?? (host === "vimeo.com" ? parts[1] : undefined);
    const h = hash && /^[a-f0-9]{6,20}$/i.test(hash) ? `?h=${hash}` : "";
    return { provider: "vimeo", src: `https://player.vimeo.com/video/${id}${h}` };
  }

  if (host === "iframe.mediadelivery.net" && (parts[0] === "embed" || parts[0] === "play")) {
    const [, library, guid] = parts;
    if (!library || !/^\d{1,10}$/.test(library) || !guid || !/^[0-9a-f-]{36}$/i.test(guid)) return null;
    return { provider: "bunny", src: `https://iframe.mediadelivery.net/embed/${library}/${guid}` };
  }

  return null;
}

/** A safe https link for references that can't be embedded. */
export function safeHttpsUrl(ref: string | null | undefined): string | null {
  if (!ref) return null;
  try {
    const url = new URL(ref.trim());
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}
