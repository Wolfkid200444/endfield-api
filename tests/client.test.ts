import { describe, expect, it } from "vitest";
import { EndfieldClient } from "../src/client.js";
import {
  CHARACTER_GACHA_POOL_TYPES,
  getGiftCodeErrorMessage,
  OAUTH_APP_CODES,
} from "../src/constants.js";
import { EndfieldAuthError, EndfieldHttpError } from "../src/errors.js";
import type { FetchLike } from "../src/http.js";
import { signRequest } from "../src/signing.js";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function createMockFetch(
  responder: (req: CapturedRequest) => { status?: number; body: unknown },
): { fetch: FetchLike; requests: CapturedRequest[] } {
  const requests: CapturedRequest[] = [];
  const mockFetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    const headers: Record<string, string> = {};
    if (init?.headers) {
      const h = new Headers(init.headers);
      h.forEach((value, key) => {
        headers[key.toLowerCase()] = value;
      });
    }
    const captured: CapturedRequest = {
      url,
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    requests.push(captured);

    const { status = 200, body } = responder(captured);
    const text = typeof body === "string" ? body : JSON.stringify(body);
    return new Response(text, {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: mockFetch, requests };
}

const FIXED_NOW = 1_700_000_000_000;
const FIXED_TS = "1700000000";

describe("EndfieldClient", () => {
  it("authenticates with email/password and grants OAuth2 codes", async () => {
    const { fetch, requests } = createMockFetch((req) => {
      if (req.url.endsWith("/user/auth/v1/token_by_email_password")) {
        return {
          body: {
            status: 0,
            msg: "OK",
            type: "A",
            data: {
              token: "acc-token",
              hgId: "hg-1",
              email: "a@b.com",
              isLatestUserAgreement: true,
            },
          },
        };
      }
      if (req.url.endsWith("/user/oauth2/v2/grant")) {
        return {
          body: {
            status: 0,
            msg: "OK",
            type: "A",
            data: { uid: "u-1", code: "oauth-code", token: "u8-grant" },
          },
        };
      }
      return {
        body: {
          code: 0,
          message: "OK",
          timestamp: FIXED_TS,
          data: {
            cred: "sk-cred",
            userId: "sk-user",
            token: "sk-sign-token",
            userKind: 1,
            roleId: "role-1",
          },
        },
      };
    });

    const client = new EndfieldClient({ fetch, now: () => FIXED_NOW });

    const login = await client.tokenByEmailPassword("a@b.com", "secret");
    expect(login.data.token).toBe("acc-token");
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({
      email: "a@b.com",
      password: "secret",
    });

    const grantShort = await client.grantOAuth2("acc-token", false);
    expect(grantShort.data.code).toBe("oauth-code");
    expect(JSON.parse(requests[1]?.body ?? "{}")).toEqual({
      token: "acc-token",
      appCode: OAUTH_APP_CODES.SKPORT,
      type: 0,
    });

    await client.grantOAuth2("acc-token", true);
    expect(JSON.parse(requests[2]?.body ?? "{}")).toEqual({
      token: "acc-token",
      appCode: OAUTH_APP_CODES.U8,
      type: 1,
    });

    const refreshed = await client.refreshCredentials("acc-token");
    expect(refreshed).toMatchObject({
      uid: "u-1",
      code: "oauth-code",
      cred: "sk-cred",
      userId: "sk-user",
      token: "sk-sign-token",
    });
  });

  it("signs SKPort card, indie-hard, crisis-contract, and binding requests properly", async () => {
    const { fetch, requests } = createMockFetch(() => ({
      body: { code: 0, message: "OK", timestamp: FIXED_TS, data: {} },
    }));

    const client = new EndfieldClient({
      fetch,
      now: () => FIXED_NOW,
      defaultLanguage: "ja-JP",
    });

    await client.getPlayerBinding("cred-1", "tok-1");
    expect(requests[0]?.url).toBe(
      "https://zonai.skport.com/api/v1/game/player/binding",
    );
    expect(requests[0]?.headers["sign"]).toBe(
      signRequest("/api/v1/game/player/binding", FIXED_TS, "tok-1"),
    );
    expect(requests[0]?.headers["accept-language"]).toBe("ja-JP");

    await client.fetchCardDetail("10001", 3, "sk-1", "cred-1", "tok-1");
    expect(requests[1]?.url).toBe(
      "https://zonai.skport.com/api/v1/game/endfield/card/detail?roleId=10001&serverId=3&userId=sk-1",
    );
    expect(requests[1]?.headers["sign"]).toBe(
      signRequest(
        "/api/v1/game/endfield/card/detailroleId=10001&serverId=3&userId=sk-1",
        FIXED_TS,
        "tok-1",
      ),
    );

    await client.fetchIndieHard("10001", 3, "sk-1", "cred-1", "tok-1");
    expect(requests[2]?.headers["sign"]).toBe(
      signRequest(
        "/api/v1/game/endfield/card/indie-hardroleId=10001&serverId=3&userId=sk-1",
        FIXED_TS,
        "tok-1",
      ),
    );

    await client.fetchCrisisContract(
      "10001",
      2,
      "sk-1",
      "cc-42",
      "cred-1",
      "tok-1",
    );
    expect(requests[3]?.url).toContain("contractId=cc-42");
    expect(requests[3]?.headers["sign"]).toBe(
      signRequest(
        "/api/v1/game/endfield/card/crisis-contractroleId=10001&serverId=2&userId=sk-1&contractId=cc-42",
        FIXED_TS,
        "tok-1",
      ),
    );
  });

  it("sends attendance headers and signs POST claimAttendance with empty body", async () => {
    const { fetch, requests } = createMockFetch(() => ({
      body: { code: 0, message: "OK", timestamp: FIXED_TS, data: {} },
    }));

    const client = new EndfieldClient({ fetch, now: () => FIXED_NOW });

    await client.fetchAttendance("10001", 3, "cred-1", "tok-1", "zh-CN");
    expect(requests[0]?.method).toBe("GET");
    expect(requests[0]?.headers["sk-game-role"]).toBe("3_10001_3");
    expect(requests[0]?.headers["sk-language"]).toBe("zh_Hans");

    await client.claimAttendance("10001", 3, "cred-1", "tok-1", "en-US");
    expect(requests[1]?.method).toBe("POST");
    expect(requests[1]?.body).toBeUndefined();
    expect(requests[1]?.headers["sign"]).toBe(
      signRequest("/web/v1/game/endfield/attendance", FIXED_TS, "tok-1", ""),
    );
  });

  it("handles gift codes, bulletins, calculator, search, and wishes endpoints", async () => {
    const { fetch, requests } = createMockFetch(() => ({
      body: {
        code: 0,
        msg: "OK",
        message: "OK",
        timestamp: FIXED_TS,
        data: {},
      },
    }));

    const client = new EndfieldClient({ fetch, now: () => FIXED_NOW });

    await client.redeemGiftCode("ENDFIELD2026", "u8-tok", 3);
    expect(requests[0]?.url).toBe(
      "https://game-hub.gryphline.com/giftcode/api/redeem",
    );
    expect(JSON.parse(requests[0]?.body ?? "{}")).toEqual({
      code: "ENDFIELD2026",
      token: "u8-tok",
      serverId: "3",
      platform: "Windows",
      channelId: "6",
      confirm: false,
    });

    await client.fetchBulletinAggregate("ko-KR");
    expect(requests[1]?.url).toContain("lang=ko-kr");

    await client.fetchBulletinDetail("cid-99", "en-US");
    expect(requests[2]?.url).toBe(
      "https://game-hub.gryphline.com/bulletin/detail/cid-99?lang=en-us&code=endfield_U35PW8",
    );

    await client.fetchWebNewsBulletins("en-US", 2, 20);
    expect(requests[3]?.url).toBe(
      "https://web-news.gryphline.com/api/bulletin?lang=en-us&code=arknights_endfield_official&page=2&pageSize=20",
    );

    await client.getCalculateRules(
      "cred-1",
      "tok-1",
      ["chr_1", "chr_2"],
      ["wpn_1"],
    );
    expect(requests[4]?.url).toBe(
      "https://zonai.skport.com/web/v1/game/endfield/calculate/rules?charIds=chr_1,chr_2&weaponIds=wpn_1",
    );

    await client.searchChars("cred-1", "tok-1", "10001", 3, "Endmin", 1, 20);
    expect(requests[5]?.url).toBe(
      "https://zonai.skport.com/web/v1/game/endfield/search-chars?keyword=Endmin&page=1&pageSize=20",
    );

    await client.getWishes({
      u8Token: "u8+tok",
      serverId: 3,
      poolType: CHARACTER_GACHA_POOL_TYPES.standard,
      hasMore: true,
      seqId: "42",
    });
    expect(requests[6]?.url).toBe(
      "https://ef-webview.gryphline.com/api/record/char?lang=en-us&pool_type=E_CharacterGachaPoolType_Standard&token=u8%2Btok&server_id=3&seq_id=42",
    );

    await client.getWeaponWishes({
      u8Token: "u8-tok",
      serverId: 2,
    });
    expect(requests[7]?.url).toBe(
      "https://ef-webview.gryphline.com/api/record/weapon?lang=en-us&token=u8-tok&server_id=2",
    );
  });

  it("throws typed EndfieldHttpError on HTTP failures and EndfieldAuthError on U8 auth failure", async () => {
    const { fetch: failHttp } = createMockFetch(() => ({
      status: 502,
      body: { error: "bad gateway" },
    }));
    const httpClient = new EndfieldClient({ fetch: failHttp });
    await expect(httpClient.fetchWebNewsBulletins()).rejects.toThrow(
      EndfieldHttpError,
    );

    const { fetch: failGrant } = createMockFetch(() => ({
      body: { status: 401, msg: "token expired", type: "A", data: {} },
    }));
    const authClient = new EndfieldClient({ fetch: failGrant });
    await expect(
      authClient.generateCredByU8Token("bad-token", "uid-1"),
    ).rejects.toThrow(EndfieldAuthError);

    expect(getGiftCodeErrorMessage(11004)).toBe("This code has expired.");
    expect(getGiftCodeErrorMessage(99999, "Custom error")).toBe("Custom error");
  });
});
