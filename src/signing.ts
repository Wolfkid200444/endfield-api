import { createHash, createHmac } from "node:crypto";

export const SKPORT_PLATFORM = "3";
export const SKPORT_VNAME = "1.0.0";
export const SKPORT_VCODE = "100000018";

export interface SignHeadersInput {
  platform?: string;
  dId?: string;
  vName?: string;
}

/**
 * Generate the HMAC-SHA256 + MD5 request signature required by SKPort (`zonai.skport.com`).
 *
 * When a path contains a query string (e.g. `/api/v1/game/endfield/card/detail?roleId=1`),
 * SKPort expects the `?` separator to be omitted before signing
 * (`/api/v1/game/endfield/card/detailroleId=1`). This function strips the first `?`
 * automatically so callers may pass either raw paths or pre-stripped paths.
 *
 * @param path - Endpoint path with optional query string.
 * @param timestamp - Unix timestamp in seconds as a string.
 * @param token - Signing token (typically from `generateCredByCode` or `refreshAccountToken`).
 * @param body - Optional serialized JSON request body (for POST requests).
 * @param headerOverrides - Optional signing header fields.
 */
export function signRequest(
  path: string,
  timestamp: string,
  token: string,
  body = "",
  headerOverrides?: SignHeadersInput,
): string {
  const normalizedPath = path.replace("?", "");
  const headerJson = JSON.stringify({
    platform: headerOverrides?.platform ?? SKPORT_PLATFORM,
    timestamp,
    dId: headerOverrides?.dId ?? "",
    vName: headerOverrides?.vName ?? SKPORT_VNAME,
  });

  const payload = `${normalizedPath}${body}${timestamp}${headerJson}`;
  const hmac = createHmac("sha256", token).update(payload).digest("hex");
  return createHash("md5").update(hmac).digest("hex");
}

/**
 * Returns the current Unix timestamp in seconds as a string.
 */
export function getUnixTimestampSeconds(nowMs = Date.now()): string {
  return Math.floor(nowMs / 1000).toString();
}
