import type { EndfieldClient } from "./client.js";
import { CHARACTER_GACHA_POOL_TYPES } from "./constants.js";
import { EndfieldApiError, IncrementalCutoffNotFoundError } from "./errors.js";
import type {
  CharacterBannerKey,
  FetchAllWishesOptions,
  FetchPaginatedWishesOptions,
  GachaPoolType,
  ServerIdInput,
  WishesByBanner,
  WishImportProgressCounts,
  WishItem,
} from "./types/index.js";

const DEFAULT_PROGRESS_BATCH_SIZE = 10;

function parseSeqId(seqId: string): number | null {
  const parsed = Number.parseInt(seqId, 10);
  return Number.isNaN(parsed) ? null : parsed;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function createEmptyProgressCounts(): WishImportProgressCounts {
  return {
    special: 0,
    standard: 0,
    beginner: 0,
    joint: 0,
    weapon: 0,
  };
}

export interface ParsedGachaUrl {
  u8Token: string;
  serverId: number | null;
  lang: string | null;
  poolId: string | null;
}

/**
 * Parse a Gryphline Endfield gacha webview URL (e.g. from DevTools or game logs)
 * to extract `u8_token`, `server`, `lang`, and `pool_id`.
 * Returns `null` if the URL is invalid or does not contain a `u8_token`/`token` query param.
 */
export function parseGachaUrl(input: string): ParsedGachaUrl | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  const u8Token =
    url.searchParams.get("u8_token") ?? url.searchParams.get("token");
  if (!u8Token) {
    return null;
  }

  const rawServer =
    url.searchParams.get("server") ?? url.searchParams.get("server_id");
  const parsedServer =
    rawServer !== null ? Number.parseInt(rawServer, 10) : NaN;

  return {
    u8Token,
    serverId: Number.isNaN(parsedServer) ? null : parsedServer,
    lang: url.searchParams.get("lang"),
    poolId: url.searchParams.get("pool_id"),
  };
}

/**
 * Paginate through all character headhunting records for a single pool type.
 */
export async function fetchCharacterWishHistory(
  client: EndfieldClient,
  u8Token: string,
  serverId: ServerIdInput,
  poolType: GachaPoolType = CHARACTER_GACHA_POOL_TYPES.special,
  options: FetchPaginatedWishesOptions = {},
): Promise<WishItem[]> {
  const wishes: WishItem[] = [];
  const effectiveBatchSize = Math.max(
    1,
    options.progressBatchSize ?? DEFAULT_PROGRESS_BATCH_SIZE,
  );
  let hasMore = false;
  let seqId = "";
  let reachedKnownSeq = false;
  let exhaustedHistory = false;
  let lastReportedCount = 0;

  do {
    if (hasMore && options.delayMs && options.delayMs > 0) {
      await sleep(options.delayMs);
    }

    const response = await client.getWishes({
      u8Token,
      serverId,
      poolType,
      ...(options.lang !== undefined ? { lang: options.lang } : {}),
      hasMore,
      seqId,
    });

    if (response.code !== 0) {
      throw new EndfieldApiError(
        `Failed to fetch ${poolType} wishes: ${response.msg || `code ${response.code}`}`,
        {
          code: response.code,
          endpoint: "/api/record/char",
          payload: response,
        },
      );
    }

    const list = response.data?.list ?? [];
    if (list.length === 0) {
      exhaustedHistory = true;
      break;
    }

    for (const wish of list) {
      if (options.stopAtSeqId !== undefined) {
        const wishSeq = parseSeqId(wish.seqId);
        if (wishSeq !== null && wishSeq <= options.stopAtSeqId) {
          reachedKnownSeq = true;
          break;
        }
      }

      wishes.push(wish);

      if (
        options.onProgress &&
        wishes.length - lastReportedCount >= effectiveBatchSize
      ) {
        lastReportedCount = wishes.length;
        await options.onProgress(wishes.length);
      }
    }

    if (reachedKnownSeq) {
      break;
    }

    hasMore = Boolean(response.data.hasMore);
    if (!hasMore) {
      exhaustedHistory = true;
    }
    seqId = list[list.length - 1]?.seqId ?? "";
  } while (hasMore);

  if (options.onProgress && wishes.length !== lastReportedCount) {
    await options.onProgress(wishes.length);
  }

  if (
    options.stopAtSeqId !== undefined &&
    wishes.length > 0 &&
    !reachedKnownSeq &&
    exhaustedHistory
  ) {
    throw new IncrementalCutoffNotFoundError(poolType, options.stopAtSeqId);
  }

  return wishes;
}

/**
 * Paginate through all weapon supply records.
 */
export async function fetchWeaponWishHistory(
  client: EndfieldClient,
  u8Token: string,
  serverId: ServerIdInput,
  options: FetchPaginatedWishesOptions = {},
): Promise<WishItem[]> {
  const wishes: WishItem[] = [];
  const effectiveBatchSize = Math.max(
    1,
    options.progressBatchSize ?? DEFAULT_PROGRESS_BATCH_SIZE,
  );
  let hasMore = false;
  let seqId = "";
  let reachedKnownSeq = false;
  let exhaustedHistory = false;
  let lastReportedCount = 0;

  do {
    if (hasMore && options.delayMs && options.delayMs > 0) {
      await sleep(options.delayMs);
    }

    const response = await client.getWeaponWishes({
      u8Token,
      serverId,
      ...(options.lang !== undefined ? { lang: options.lang } : {}),
      hasMore,
      seqId,
    });

    if (response.code !== 0) {
      throw new EndfieldApiError(
        `Failed to fetch weapon wishes: ${response.msg || `code ${response.code}`}`,
        {
          code: response.code,
          endpoint: "/api/record/weapon",
          payload: response,
        },
      );
    }

    const list = response.data?.list ?? [];
    if (list.length === 0) {
      exhaustedHistory = true;
      break;
    }

    for (const wish of list) {
      if (options.stopAtSeqId !== undefined) {
        const wishSeq = parseSeqId(wish.seqId);
        if (wishSeq !== null && wishSeq <= options.stopAtSeqId) {
          reachedKnownSeq = true;
          break;
        }
      }

      wishes.push(wish);

      if (
        options.onProgress &&
        wishes.length - lastReportedCount >= effectiveBatchSize
      ) {
        lastReportedCount = wishes.length;
        await options.onProgress(wishes.length);
      }
    }

    if (reachedKnownSeq) {
      break;
    }

    hasMore = Boolean(response.data.hasMore);
    if (!hasMore) {
      exhaustedHistory = true;
    }
    seqId = list[list.length - 1]?.seqId ?? "";
  } while (hasMore);

  if (options.onProgress && wishes.length !== lastReportedCount) {
    await options.onProgress(wishes.length);
  }

  if (
    options.stopAtSeqId !== undefined &&
    wishes.length > 0 &&
    !reachedKnownSeq &&
    exhaustedHistory
  ) {
    throw new IncrementalCutoffNotFoundError("weapon", options.stopAtSeqId);
  }

  return wishes;
}

/**
 * Fetch wish history across all 4 character pools (`special`, `standard`, `beginner`, `joint`)
 * and the `weapon` pool.
 */
export async function fetchAllWishes(
  client: EndfieldClient,
  u8Token: string,
  serverId: ServerIdInput,
  options: FetchAllWishesOptions = {},
): Promise<WishesByBanner> {
  const progressCounts = createEmptyProgressCounts();
  const result: WishesByBanner = {
    special: [],
    standard: [],
    beginner: [],
    joint: [],
    weapon: [],
  };

  const bannerEntries = Object.entries(CHARACTER_GACHA_POOL_TYPES) as Array<
    [
      CharacterBannerKey,
      (typeof CHARACTER_GACHA_POOL_TYPES)[CharacterBannerKey],
    ]
  >;

  for (const [bannerKey, poolType] of bannerEntries) {
    const stopAtSeqId = options.seqCutoffs?.[bannerKey];
    result[bannerKey] = await fetchCharacterWishHistory(
      client,
      u8Token,
      serverId,
      poolType,
      {
        ...(stopAtSeqId !== undefined ? { stopAtSeqId } : {}),
        ...(options.lang !== undefined ? { lang: options.lang } : {}),
        ...(options.progressBatchSize !== undefined
          ? { progressBatchSize: options.progressBatchSize }
          : {}),
        ...(options.delayMs !== undefined ? { delayMs: options.delayMs } : {}),
        onProgress: async (count) => {
          progressCounts[bannerKey] = count;
          await options.onProgress?.({ ...progressCounts });
        },
      },
    );
  }

  const weaponCutoff = options.seqCutoffs?.weapon;
  result.weapon = await fetchWeaponWishHistory(client, u8Token, serverId, {
    ...(weaponCutoff !== undefined ? { stopAtSeqId: weaponCutoff } : {}),
    ...(options.lang !== undefined ? { lang: options.lang } : {}),
    ...(options.progressBatchSize !== undefined
      ? { progressBatchSize: options.progressBatchSize }
      : {}),
    ...(options.delayMs !== undefined ? { delayMs: options.delayMs } : {}),
    onProgress: async (count) => {
      progressCounts.weapon = count;
      await options.onProgress?.({ ...progressCounts });
    },
  });

  await options.onProgress?.({ ...progressCounts });
  return result;
}
