import { deflateSync, crc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { degrees, PDFDocument } from "pdf-lib";
import {
  COURSE_FILE_MAX_BYTES,
  courseFilePath,
  courseFileProblem,
  downloadName,
  formatBytes,
} from "@/lib/training-files/course-files";
import { cornerForCentre, displayedSize, placeImage, stampFacts, stampPdf } from "@/lib/training-files/stamp-pdf";

const COURSE = "3f1c2b9e-1111-4a2b-9c3d-123456789abc";
const FILE = "7a0c2b9e-2222-4a2b-9c3d-123456789abc";

/** A solid-colour RGBA PNG made by hand, so the test needs no canvas. */
function png(w: number, h: number): Uint8Array {
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(w * 4, 128)]);
  const raw = Buffer.concat(Array.from({ length: h }, () => row));
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", Buffer.alloc(0)),
    ]),
  );
}

describe("course file rules", () => {
  it("accepts PDF documents and common videos, refuses the rest", () => {
    expect(courseFileProblem("document", { type: "application/pdf", size: 10 })).toBeNull();
    expect(courseFileProblem("document", { type: "application/vnd.ms-powerpoint", size: 10 })).toBe("type");
    expect(courseFileProblem("document", { type: "video/mp4", size: 10 })).toBe("type");
    expect(courseFileProblem("video", { type: "video/mp4", size: 10 })).toBeNull();
    expect(courseFileProblem("video", { type: "video/webm", size: 10 })).toBeNull();
    expect(courseFileProblem("video", { type: "application/pdf", size: 10 })).toBe("type");
  });

  it("enforces the 50 MB limit and refuses empty files", () => {
    expect(courseFileProblem("video", { type: "video/mp4", size: COURSE_FILE_MAX_BYTES })).toBeNull();
    expect(courseFileProblem("video", { type: "video/mp4", size: COURSE_FILE_MAX_BYTES + 1 })).toBe("tooBig");
    expect(courseFileProblem("document", { type: "application/pdf", size: 0 })).toBe("empty");
  });

  it("names the storage path in the course's folder, by type", () => {
    expect(courseFilePath(COURSE, FILE, "application/pdf")).toBe(`${COURSE}/${FILE}.pdf`);
    expect(courseFilePath(COURSE, FILE, "video/mp4")).toBe(`${COURSE}/${FILE}.mp4`);
    expect(courseFilePath(COURSE, FILE, "text/html")).toBeNull();
  });

  it("makes safe download names and readable sizes", () => {
    expect(downloadName("Week 1: Intro/Scope", "a.pdf")).toBe("Week 1 Intro Scope.pdf");
    expect(downloadName(null, "my file.MP4")).toBe("my file.mp4");
    expect(downloadName("../../x", "x.pdf")).not.toContain("/");
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB");
  });
});

describe("stamp placement", () => {
  const base = { x: 0, y: 0, width: 600, height: 800 };

  it("swaps the size of a sideways page", () => {
    expect(displayedSize({ ...base, rotation: 0 })).toEqual({ width: 600, height: 800 });
    expect(displayedSize({ ...base, rotation: 90 })).toEqual({ width: 800, height: 600 });
  });

  it("puts the displayed bottom-left corner on the right corner of the page, whatever its rotation", () => {
    expect(placeImage({ ...base, rotation: 0 }, 0, 0)).toEqual({ x: 0, y: 0, rotate: 0 });
    // Rotated 90 clockwise: the reader's bottom-left is the page's bottom-right.
    expect(placeImage({ ...base, rotation: 90 }, 0, 0)).toEqual({ x: 600, y: 0, rotate: 90 });
    expect(placeImage({ ...base, rotation: 180 }, 0, 0)).toEqual({ x: 600, y: 800, rotate: 180 });
    expect(placeImage({ ...base, rotation: 270 }, 0, 0)).toEqual({ x: 0, y: 800, rotate: 270 });
  });

  it("follows a crop box that does not start at the origin", () => {
    expect(placeImage({ x: 10, y: 20, width: 600, height: 800, rotation: 0 }, 5, 6)).toEqual({
      x: 15,
      y: 26,
      rotate: 0,
    });
  });

  it("centres a turned image on a point", () => {
    const c = cornerForCentre(100, 100, 40, 20, 0);
    expect(c).toEqual({ x: 80, y: 90 });
    const turned = cornerForCentre(100, 100, 40, 20, 90);
    expect(turned.x).toBeCloseTo(110);
    expect(turned.y).toBeCloseTo(80);
  });

  it("lists the three facts with their labels", () => {
    expect(
      stampFacts({ name: "Ali", course: "PMP", date: "1 Jan" }, { name: "Trainee", course: "Course", date: "Date" }),
    ).toEqual(["Trainee: Ali", "Course: PMP", "Date: 1 Jan"]);
  });
});

describe("stampPdf", () => {
  it("adds the stamp images to every page and keeps the page count and sizes", async () => {
    const src = await PDFDocument.create();
    src.addPage([600, 800]);
    const sideways = src.addPage([600, 800]);
    sideways.setRotation(degrees(90));
    src.addPage([300, 300]);
    const original = await src.save();

    const out = await stampPdf(original, {
      footer: png(40, 2),
      footerAspect: 20,
      mark: png(16, 4),
      markAspect: 4,
    });
    expect(out.length).toBeGreaterThan(original.length);

    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(3);
    expect(doc.getPage(0).getSize()).toEqual({ width: 600, height: 800 });
    expect(doc.getPage(1).getRotation().angle).toBe(90);
    // The two images are embedded once and drawn on every page.
    const images = doc.context
      .enumerateIndirectObjects()
      .filter(([, o]) => /\/Subtype\s*\/Image/.test(String((o as { dict?: unknown }).dict ?? "")));
    expect(images.length).toBeGreaterThanOrEqual(2);
    for (const page of doc.getPages()) {
      expect(String(page.node.Resources())).toMatch(/XObject/);
    }
  });

  it("refuses a file that is not a PDF instead of returning it unstamped", async () => {
    await expect(
      stampPdf(new TextEncoder().encode("not a pdf"), { footer: png(4, 1), footerAspect: 4, mark: png(4, 1), markAspect: 4 }),
    ).rejects.toThrow();
  });
});
