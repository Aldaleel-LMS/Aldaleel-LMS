import { describe, expect, it } from "vitest";
import { quotationSchema } from "@/lib/validation/requests";

const id = "6f1c3c1e-8a7b-4c39-9f43-2d1f0a5b7e10";
const base = { organization_name: "ACME", contact_name: "Ali", email: "a@b.ly" };
const ids = (course_ids?: string | string[]) => quotationSchema.parse({ ...base, course_ids }).course_ids;

describe("quotation course checkboxes", () => {
  it("accepts none, one or several ticked courses", () => {
    expect(ids()).toEqual([]);
    expect(ids(id)).toEqual([id]);
    expect(ids([id, id])).toEqual([id, id]);
  });
});
