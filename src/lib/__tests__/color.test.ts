import { describe, expect, it } from "vitest";
import { readableInkFor, relativeLuminance } from "../color";

describe("readableInkFor", () => {
  it("uses dark ink on amber, where white text fails contrast", () => {
    expect(readableInkFor("#CA8A04")).toBe("#111814");
  });

  it("keeps white ink on dark green", () => {
    expect(readableInkFor("#15803D")).toBe("#ffffff");
  });

  it("falls back to white for malformed colors", () => {
    expect(readableInkFor("not-a-color")).toBe("#ffffff");
    expect(relativeLuminance("not-a-color")).toBe(0);
  });
});
