import { describe, expect, it } from "vitest";
import { safeHttpsUrl, toEmbed } from "@/lib/learning/embed";

describe("toEmbed", () => {
  it("embeds YouTube links in privacy-enhanced mode", () => {
    const want = "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?rel=0";
    expect(toEmbed("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=10")?.src).toBe(want);
    expect(toEmbed("https://youtu.be/dQw4w9WgXcQ")?.src).toBe(want);
    expect(toEmbed("https://youtube.com/shorts/dQw4w9WgXcQ")?.src).toBe(want);
    expect(toEmbed("https://www.youtube.com/embed/dQw4w9WgXcQ")?.src).toBe(want);
  });
  it("embeds Vimeo links, keeping an unlisted hash", () => {
    expect(toEmbed("https://vimeo.com/123456789")?.src).toBe("https://player.vimeo.com/video/123456789");
    expect(toEmbed("https://vimeo.com/123456789/abcdef1234")?.src).toBe(
      "https://player.vimeo.com/video/123456789?h=abcdef1234",
    );
    expect(toEmbed("https://player.vimeo.com/video/123456789?h=abc123")?.provider).toBe("vimeo");
  });
  it("embeds Bunny Stream links", () => {
    const guid = "0d3b1f2a-1234-4abc-9def-0123456789ab";
    expect(toEmbed(`https://iframe.mediadelivery.net/play/12345/${guid}`)?.src).toBe(
      `https://iframe.mediadelivery.net/embed/12345/${guid}`,
    );
  });
  it("refuses other hosts, plain http and malformed ids", () => {
    expect(toEmbed("https://evil.example/embed/x")).toBeNull();
    expect(toEmbed("http://youtu.be/dQw4w9WgXcQ")).toBeNull();
    expect(toEmbed("https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(toEmbed("https://youtu.be/short")).toBeNull();
    expect(toEmbed("javascript:alert(1)")).toBeNull();
    expect(toEmbed("not a url")).toBeNull();
    expect(toEmbed(null)).toBeNull();
  });
  it("only passes https links through as links", () => {
    expect(safeHttpsUrl("https://example.com/a")).toBe("https://example.com/a");
    expect(safeHttpsUrl("http://example.com/a")).toBeNull();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
  });
});
