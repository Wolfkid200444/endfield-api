import type { CHARACTER_GACHA_POOL_TYPES } from "../constants.js";
import type { ServerIdInput } from "./common.js";

export type CharacterBannerKey = keyof typeof CHARACTER_GACHA_POOL_TYPES;
export type CharacterGachaPoolType =
  (typeof CHARACTER_GACHA_POOL_TYPES)[CharacterBannerKey];

export type GachaPoolType = CharacterGachaPoolType | (string & {});
export type WishBannerKey = CharacterBannerKey | "weapon";

export interface WishItem {
  poolId: string;
  poolName: string;
  charId?: string;
  charName?: string;
  weaponId?: string;
  weaponName?: string;
  rarity: number;
  isFree: boolean;
  isNew: boolean;
  gachaTs: string;
  seqId: string;
}

export interface WishesData {
  list: WishItem[];
  hasMore: boolean;
}

export interface WishesResponse {
  code: number;
  data: WishesData;
  msg: string;
}

export interface WeaponWishesData {
  list: WishItem[];
  hasMore: boolean;
}

export interface WeaponWishesResponse {
  code: number;
  data: WeaponWishesData;
  msg: string;
}

export interface WeaponWishData {
  poolId: string;
  poolName: string;
  weaponId: string;
  weaponName: string;
  rarity: number;
  isFree: boolean;
  isNew: boolean;
  gachaTs: string;
  seqId: string;
}

export interface GetWishesParams {
  u8Token: string;
  serverId: ServerIdInput;
  poolType?: GachaPoolType;
  lang?: string;
  hasMore?: boolean;
  seqId?: string;
}

export interface GetWeaponWishesParams {
  u8Token: string;
  serverId: ServerIdInput;
  lang?: string;
  hasMore?: boolean;
  seqId?: string;
}

export type WishesByBanner = Record<WishBannerKey, WishItem[]>;
export type WishImportProgressCounts = Record<WishBannerKey, number>;
export type WishImportProgressCallback = (
  counts: WishImportProgressCounts,
) => void | Promise<void>;

export interface FetchPaginatedWishesOptions {
  /** Stop fetching once a record with `Number(seqId) <= stopAtSeqId` is encountered. */
  stopAtSeqId?: number;
  /** Optional language/locale override for banner/item names. */
  lang?: string;
  /** Called periodically with the number of wishes fetched so far. */
  onProgress?: (fetchedCount: number) => void | Promise<void>;
  /** Minimum number of newly fetched records between `onProgress` callbacks (default: 10). */
  progressBatchSize?: number;
  /** Optional delay in milliseconds between paginated requests. */
  delayMs?: number;
}

export interface FetchAllWishesOptions {
  /** Per-banner incremental cutoffs (`seqId`). */
  seqCutoffs?: Partial<Record<WishBannerKey, number>>;
  /** Optional language/locale override for banner/item names. */
  lang?: string;
  /** Called periodically with counts fetched across every banner. */
  onProgress?: WishImportProgressCallback;
  /** Minimum number of newly fetched records between `onProgress` callbacks (default: 10). */
  progressBatchSize?: number;
  /** Optional delay in milliseconds between paginated requests. */
  delayMs?: number;
}
