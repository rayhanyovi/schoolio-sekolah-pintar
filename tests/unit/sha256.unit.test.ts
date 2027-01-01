import { createHash, randomBytes } from "node:crypto";
import { sha256Fallback } from "@/lib/sha256";

describe("sha256Fallback", () => {
  it.each([0, 3, 55, 56, 63, 64, 65, 1000, 70_001])(
    "sama dengan hasil Node untuk %i byte",
    (size) => {
      const data = randomBytes(size);
      expect(sha256Fallback(new Uint8Array(data))).toBe(
        createHash("sha256").update(data).digest("hex"),
      );
    },
  );
});
