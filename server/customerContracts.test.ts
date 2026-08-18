import { describe, expect, it } from "vitest";
import { customerCreateSchema } from "./customerContracts";

describe("customerCreateSchema", () => {
  it("accepts a clean customer payload and normalizes empty optional values", () => {
    const result = customerCreateSchema.parse({
      displayName: "مؤسسة المدار الرقمي",
      kind: "business",
      phone: "",
      email: "",
    });

    expect(result).toEqual({
      displayName: "مؤسسة المدار الرقمي",
      kind: "business",
      phone: undefined,
      email: undefined,
    });
  });

  it("rejects an underspecified name and an invalid email", () => {
    const result = customerCreateSchema.safeParse({
      displayName: "أ",
      kind: "person",
      email: "not-an-email",
    });

    expect(result.success).toBe(false);
  });
});
