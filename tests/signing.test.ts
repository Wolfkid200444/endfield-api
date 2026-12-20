import { createHash, createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { getUnixTimestampSeconds, signRequest } from "../src/signing.js";

function referenceSignature(
  pathWithoutQuestion: string,
  timestamp: string,
  token: string,
  body = "",
): string {
  const headerJson = JSON.stringify({
    platform: "3",
    timestamp,
    dId: "",
    vName: "1.0.0",
  });
  const hmac = createHmac("sha256", token)
    .update(`${pathWithoutQuestion}${body}${timestamp}${headerJson}`)
    .digest("hex");
  return createHash("md5").update(hmac).digest("hex");
}

describe("signRequest", () => {
  it("matches the SKPort HMAC-SHA256 + MD5 signing algorithm for plain paths", () => {
    const sig = signRequest(
      "/api/v1/game/player/binding",
      "1700000000",
      "test-token",
    );
    expect(sig).toBe(
      referenceSignature(
        "/api/v1/game/player/binding",
        "1700000000",
        "test-token",
      ),
    );
  });

  it("strips the query '?' separator before signing", () => {
    const withQuestion = signRequest(
      "/api/v1/game/endfield/card/detail?roleId=123&serverId=3&userId=456",
      "1700000000",
      "test-token",
    );
    const withoutQuestion = referenceSignature(
      "/api/v1/game/endfield/card/detailroleId=123&serverId=3&userId=456",
      "1700000000",
      "test-token",
    );
    expect(withQuestion).toBe(withoutQuestion);
  });

  it("includes serialized request body in signature payload", () => {
    const body = JSON.stringify({ serverId: "3", token: "u8-tok" });
    const sig = signRequest(
      "/web/v1/user/auth/generate_cred_by_u8token",
      "1700000000",
      "refresh-token",
      body,
    );
    expect(sig).toBe(
      referenceSignature(
        "/web/v1/user/auth/generate_cred_by_u8token",
        "1700000000",
        "refresh-token",
        body,
      ),
    );
  });

  it("computes unix timestamps in seconds", () => {
    expect(getUnixTimestampSeconds(1_700_000_999_999)).toBe("1700000999");
  });
});
