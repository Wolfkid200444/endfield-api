import { describe, expect, it } from "vitest";
import { EndfieldClient } from "../src/client.js";
import { CHARACTER_GACHA_POOL_TYPES } from "../src/constants.js";
import {
  EndfieldApiError,
  IncrementalCutoffNotFoundError,
} from "../src/errors.js";
import type { FetchLike } from "../src/http.js";
import type { WishItem } from "../src/types/index.js";
import {
  fetchAllWishes,
  fetchCharacterWishHistory,
  fetchWeaponWishHistory,
  parseGachaUrl,
} from "../src/wishes.js";

function makeWish(seqId: number, kind: "char" | "weapon" = "char"): WishItem {
  return {
    poolId: "pool_1",
    poolName: "Test Pool",
    ...(kind === "char"
      ? { charId: `chr_${seqId}`, charName: `Char ${seqId}` }
      : { weaponId: `wpn_${seqId}`, weaponName: `Weapon ${seqId}` }),
    rarity: 5,
    isFree: false,
    isNew: false,
    gachaTs: String(1_700_000_000 + seqId),
    seqId: String(seqId),
  };
}

describe("wishes pagination & URL parsing", () => {
  it("parses gacha webview URLs cleanly", () => {
    const parsed = parseGachaUrl(
      "https://ef-webview.gryphline.com/page/gacha_char?pool_id=special_1_0_3&u8_token=abc%2B123&server=3&lang=en-us",
    );
    expect(parsed).toEqual({
      u8Token: "abc+123",
      serverId: 3,
      lang: "en-us",
      poolId: "special_1_0_3",
    });

    expect(parseGachaUrl("not-a-url")).toBeNull();
    expect(parseGachaUrl("https://example.com/?foo=bar")).toBeNull();
  });

  it("paginates multi-page character wishes and stops at incremental seqId cutoff", async () => {
    const pages: Record<string, { list: WishItem[]; hasMore: boolean }> = {
      "": {
        list: [makeWish(105), makeWish(104), makeWish(103)],
        hasMore: true,
      },
      "103": { list: [makeWish(102), makeWish(101)], hasMore: false },
    };

    const fetch: FetchLike = async (input) => {
      const url = new URL(typeof input === "string" ? input : input.toString());
      const seqId = url.searchParams.get("seq_id") ?? "";
      const page = pages[seqId] ?? { list: [], hasMore: false };
      return new Response(JSON.stringify({ code: 0, msg: "OK", data: page }), {
        status: 200,
      });
    };

    const client = new EndfieldClient({ fetch });

    // Full history
    const progressEvents: number[] = [];
    const full = await fetchCharacterWishHistory(
      client,
      "u8-tok",
      3,
      CHARACTER_GACHA_POOL_TYPES.special,
      {
        progressBatchSize: 2,
        onProgress: (count) => {
          progressEvents.push(count);
        },
      },
    );
    expect(full.map((w) => w.seqId)).toEqual([
      "105",
      "104",
      "103",
      "102",
      "101",
    ]);
    expect(progressEvents).toEqual([2, 4, 5]);

    // Incremental cutoff found
    const incremental = await fetchCharacterWishHistory(
      client,
      "u8-tok",
      3,
      CHARACTER_GACHA_POOL_TYPES.special,
      { stopAtSeqId: 103 },
    );
    expect(incremental.map((w) => w.seqId)).toEqual(["105", "104"]);

    // Incremental cutoff NOT found in history -> throws IncrementalCutoffNotFoundError
    await expect(
      fetchCharacterWishHistory(
        client,
        "u8-tok",
        3,
        CHARACTER_GACHA_POOL_TYPES.special,
        { stopAtSeqId: 50 },
      ),
    ).rejects.toThrow(IncrementalCutoffNotFoundError);
  });

  it("fetches all character and weapon banners via fetchAllWishes", async () => {
    const fetch: FetchLike = async (input) => {
      const url = new URL(typeof input === "string" ? input : input.toString());
      if (url.pathname.endsWith("/weapon")) {
        return new Response(
          JSON.stringify({
            code: 0,
            msg: "OK",
            data: { list: [makeWish(1, "weapon")], hasMore: false },
          }),
          { status: 200 },
        );
      }
      const poolType = url.searchParams.get("pool_type");
      const list =
        poolType === CHARACTER_GACHA_POOL_TYPES.special ? [makeWish(10)] : [];
      return new Response(
        JSON.stringify({
          code: 0,
          msg: "OK",
          data: { list, hasMore: false },
        }),
        { status: 200 },
      );
    };

    const client = new EndfieldClient({ fetch });
    const all = await fetchAllWishes(client, "u8-tok", 3);
    expect(all.special).toHaveLength(1);
    expect(all.standard).toHaveLength(0);
    expect(all.beginner).toHaveLength(0);
    expect(all.joint).toHaveLength(0);
    expect(all.weapon).toHaveLength(1);
  });

  it("throws EndfieldApiError when wish endpoint returns non-zero code", async () => {
    const fetch: FetchLike = async () =>
      new Response(
        JSON.stringify({ code: 40100, msg: "token invalid", data: null }),
        { status: 200 },
      );
    const client = new EndfieldClient({ fetch });
    await expect(fetchWeaponWishHistory(client, "bad", 3)).rejects.toThrow(
      EndfieldApiError,
    );
  });
});
