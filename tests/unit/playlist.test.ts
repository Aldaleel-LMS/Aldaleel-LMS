import { describe, expect, it } from "vitest";
import { courseItem, lessonItems } from "@/lib/learning/playlist";

const lesson = { id: "l", title: "Intro", videoRef: null, minutes: 5, resources: [] };
const file = (id: string, path: string | null, url: string | null = null) => ({ id, title: id, path, url });

describe("playlist", () => {
  it("leaves out a lesson with nothing to show", () => {
    expect(lessonItems(lesson)).toEqual([]);
  });
  it("lists each video and keeps the other files with the first", () => {
    const items = lessonItems({
      ...lesson,
      videoRef: "https://youtu.be/dQw4w9WgXcQ",
      resources: [file("slides", "c/s.pdf"), file("take", "c/t.mp4")],
    });
    expect(items.map((i) => i.video?.kind)).toEqual(["embed", "file"]);
    expect(items[0]?.files.map((f) => f.id)).toEqual(["slides"]);
  });
  it("plays a direct video link and opens any other link", () => {
    expect(courseItem(file("a", null, "https://x.test/a.mp4")).video?.kind).toBe("file");
    expect(courseItem(file("b", null, "https://x.test/watch")).video?.kind).toBe("link");
  });
});
