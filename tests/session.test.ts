import { describe, expect, it } from "vitest";
import { EndfieldClient } from "../src/client.js";
import type { FetchLike } from "../src/http.js";
import { EndfieldSession } from "../src/session.js";

function createSessionMockFetch(): { fetch: FetchLike; urls: string[] } {
  const urls: string[] = [];
  const fetch: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input.toString();
    urls.push(url);

    if (url.endsWith("/user/auth/v1/token_by_email_password")) {
      return new Response(
        JSON.stringify({
          status: 0,
          msg: "OK",
          type: "A",
          data: {
            token: "acc-token-1",
            hgId: "hg-100",
            email: "doc@rhodes.org",
            isLatestUserAgreement: true,
          },
        }),
      );
    }

    if (url.endsWith("/user/oauth2/v2/grant")) {
      const body = JSON.parse(String(init?.body)) as { type: number };
      return new Response(
        JSON.stringify({
          status: 0,
          msg: "OK",
          type: "A",
          data:
            body.type === 1
              ? { uid: "bind-uid-1", code: "", token: "u8-grant-tok" }
              : { uid: "bind-uid-1", code: "oauth-code-1", hgId: "hg-100" },
        }),
      );
    }

    if (url.endsWith("/web/v1/user/auth/generate_cred_by_code")) {
      return new Response(
        JSON.stringify({
          code: 0,
          message: "OK",
          timestamp: "1700000000",
          data: {
            cred: "sk-cred-1",
            userId: "sk-user-1",
            token: "sk-sign-1",
            userKind: 1,
            roleId: "role-eu",
          },
        }),
      );
    }

    if (url.endsWith("/api/v1/game/player/binding")) {
      return new Response(
        JSON.stringify({
          code: 0,
          message: "OK",
          timestamp: "1700000000",
          data: {
            list: [
              {
                gameId: 3,
                appCode: "endfield",
                bindingList: [
                  {
                    roleId: "role-asia",
                    uid: "bind-uid-asia",
                    level: 40,
                    nickName: "EndminAsia",
                    serverId: 2,
                    serverName: "Asia",
                    isChosen: false,
                    region: "asia",
                    bindId: "b1",
                    isDelete: false,
                  },
                  {
                    roleId: "role-eu",
                    uid: "bind-uid-eu",
                    level: 60,
                    nickName: "EndminEU",
                    serverId: 3,
                    serverName: "EU/NA",
                    isChosen: true,
                    region: "eu",
                    bindId: "b2",
                    isDelete: false,
                  },
                ],
              },
            ],
          },
        }),
      );
    }

    if (url.includes("/api/v1/game/endfield/card/detail")) {
      return new Response(
        JSON.stringify({
          code: 0,
          message: "OK",
          timestamp: "1700000000",
          data: {
            detail: {
              base: {
                roleId: "role-eu",
                name: "EndminEU",
                level: 60,
              },
              chars: [],
            },
          },
        }),
      );
    }

    if (url.endsWith("/account/binding/v1/u8_token_by_uid")) {
      return new Response(
        JSON.stringify({
          status: 0,
          msg: "OK",
          data: { token: "u8-final-token" },
        }),
      );
    }

    if (url.endsWith("/giftcode/api/redeem")) {
      return new Response(
        JSON.stringify({
          code: 0,
          msg: "OK",
          data: { redeemResult: { recordId: "rec-1" } },
        }),
      );
    }

    if (url.endsWith("/cookie_store/account_token")) {
      return new Response(
        JSON.stringify({
          code: 0,
          msg: "OK",
          data: { content: "acc-token-rotated" },
        }),
      );
    }

    return new Response(JSON.stringify({ code: 0, message: "OK", data: {} }));
  };

  return { fetch, urls };
}

describe("EndfieldSession", () => {
  it("initializes from email/password, selects chosen binding, derives u8Token, and rotates cookie token", async () => {
    const { fetch, urls } = createSessionMockFetch();
    const client = new EndfieldClient({ fetch });

    const session = await EndfieldSession.fromEmailPassword(
      "doc@rhodes.org",
      "pw",
      { client },
    );

    expect(session.roleId).toBe("role-eu");
    expect(session.serverId).toBe(3);
    expect(session.uid).toBe("bind-uid-eu");
    expect(session.hgId).toBe("hg-100");

    const card = await session.getCardDetail();
    expect(card.base.name).toBe("EndminEU");

    // Lazy U8 token derivation + caching
    const redeem = await session.redeemGiftCode("WELCOME");
    expect(redeem.code).toBe(0);
    expect(session.u8Token).toBe("u8-final-token");

    const u8Again = await session.getU8Token();
    expect(u8Again).toBe("u8-final-token");
    expect(
      urls.filter((u) => u.endsWith("/account/binding/v1/u8_token_by_uid")),
    ).toHaveLength(1);

    // Rotate account token
    const nextToken = await session.refreshAccountTokenCookie();
    expect(nextToken).toBe("acc-token-rotated");
    expect(session.accountToken).toBe("acc-token-rotated");
  });

  it("allows selecting a specific serverId when initializing fromAccountToken", async () => {
    const { fetch } = createSessionMockFetch();
    const session = await EndfieldSession.fromAccountToken("acc-token-1", {
      fetch,
      serverId: 2,
    });

    expect(session.roleId).toBe("role-asia");
    expect(session.serverId).toBe(2);
    expect(session.uid).toBe("bind-uid-asia");
  });
});
