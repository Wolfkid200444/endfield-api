import {
  API_ENDPOINTS,
  CHARACTER_GACHA_POOL_TYPES,
  OAUTH_APP_CODES,
} from "./constants.js";
import { EndfieldAuthError } from "./errors.js";
import { type FetchLike, HttpClient } from "./http.js";
import {
  type ApiLanguageCode,
  resolveApiLanguage,
  resolveWebLocale,
} from "./language.js";
import {
  getUnixTimestampSeconds,
  SKPORT_PLATFORM,
  SKPORT_VCODE,
  SKPORT_VNAME,
  signRequest,
} from "./signing.js";
import type {
  AccountTokenCookieResponse,
  AttendanceClaimResponse,
  AttendanceResponse,
  AuthRefreshResponse,
  BulletinAggregateResponse,
  BulletinDetailResponse,
  CalculateRulesResponse,
  CardDetailResponse,
  CredentialResponse,
  CrisisContractResponse,
  GetWeaponWishesParams,
  GetWishesParams,
  GiftCodeRedeemOptions,
  GiftCodeRedeemRequest,
  GiftCodeRedeemResponse,
  IndieHardResponse,
  MaterialListResponse,
  OAuth2GrantResponse,
  PlayerBindingResponse,
  RefreshedCredentials,
  SearchCharsResponse,
  ServerIdInput,
  TokenResponse,
  U8Credentials,
  U8TokenByUidResponse,
  UserBasicInfo,
  UserGameDataResponse,
  WeaponWishesResponse,
  WebNewsBulletinListResponse,
  WishesResponse,
} from "./types/index.js";

export interface EndfieldEndpoints {
  gryphline: string;
  zonai: string;
  gameHub: string;
  webview: string;
  webNews: string;
  webApi: string;
  binding: string;
}

export interface EndfieldClientOptions {
  /** Default locale/language used when a method's `language` argument is omitted (defaults to `"en"`). */
  defaultLanguage?: string;
  /** Custom `fetch` implementation (defaults to global `fetch`). */
  fetch?: FetchLike;
  /** Default HTTP timeout in milliseconds (defaults to `10000`). */
  timeoutMs?: number;
  /** Custom `User-Agent` header for requests that set one. */
  userAgent?: string;
  /** Override any upstream API base URL. */
  endpoints?: Partial<EndfieldEndpoints>;
  /** Optional clock provider returning epoch milliseconds (useful for deterministic testing). */
  now?: () => number;
}

const DEFAULT_ENDPOINTS: EndfieldEndpoints = {
  gryphline: API_ENDPOINTS.GRYPHLINE,
  zonai: API_ENDPOINTS.ZONAI,
  gameHub: API_ENDPOINTS.GAME_HUB,
  webview: API_ENDPOINTS.WEBVIEW,
  webNews: API_ENDPOINTS.WEB_NEWS,
  webApi: API_ENDPOINTS.WEB_API,
  binding: API_ENDPOINTS.BINDING,
};

export class EndfieldClient {
  private readonly http: HttpClient;
  private readonly endpoints: EndfieldEndpoints;
  private readonly defaultLanguage: string | undefined;
  private readonly now: () => number;

  constructor(options: EndfieldClientOptions = {}) {
    this.http = new HttpClient({
      ...(options.fetch !== undefined ? { fetch: options.fetch } : {}),
      ...(options.timeoutMs !== undefined
        ? { timeoutMs: options.timeoutMs }
        : {}),
      ...(options.userAgent !== undefined
        ? { userAgent: options.userAgent }
        : {}),
    });
    this.endpoints = {
      ...DEFAULT_ENDPOINTS,
      ...options.endpoints,
    };
    this.defaultLanguage = options.defaultLanguage;
    this.now = options.now ?? (() => Date.now());
  }

  private timestamp(): string {
    return getUnixTimestampSeconds(this.now());
  }

  private resolveLanguage(language?: string): {
    apiLanguage: ApiLanguageCode;
    webLocale: string;
  } {
    const input = language ?? this.defaultLanguage;
    return {
      apiLanguage: resolveApiLanguage(input),
      webLocale: resolveWebLocale(input),
    };
  }

  private buildSkportApiHeaders(
    cred: string,
    timestamp: string,
    sign: string,
    webLocale: string,
  ): Record<string, string> {
    return {
      cred,
      platform: SKPORT_PLATFORM,
      timestamp,
      vname: SKPORT_VNAME,
      sign,
      "accept-language": webLocale,
    };
  }

  private buildAttendanceHeaders(
    roleId: string,
    serverId: ServerIdInput,
    cred: string,
    timestamp: string,
    sign: string,
    apiLanguage: ApiLanguageCode,
  ): Record<string, string> {
    return {
      Accept: "*/*",
      cred,
      Origin: "https://game.skport.com",
      platform: SKPORT_PLATFORM,
      Referer: "https://game.skport.com/",
      sign,
      "sk-game-role": `3_${roleId}_${serverId}`,
      "sk-language": apiLanguage,
      timestamp,
      "User-Agent": this.http.userAgent,
      vname: SKPORT_VNAME,
    };
  }

  private buildCalculatorHeaders(
    roleId: string,
    serverId: ServerIdInput,
    cred: string,
    timestamp: string,
    sign: string,
    apiLanguage: ApiLanguageCode,
    webLocale: string,
  ): Record<string, string> {
    return {
      cred,
      platform: SKPORT_PLATFORM,
      timestamp,
      sign,
      vName: SKPORT_VNAME,
      "sk-game-role": `3_${roleId}_${serverId}`,
      "sk-language": apiLanguage,
      "accept-language": webLocale,
      Origin: "https://game.skport.com",
      Referer: "https://game.skport.com/",
    };
  }

  // ---------------------------------------------------------------------------
  // Authentication & OAuth2
  // ---------------------------------------------------------------------------

  /**
   * Authenticate a Gryphline account using email and password.
   */
  async tokenByEmailPassword(
    email: string,
    password: string,
  ): Promise<TokenResponse> {
    return this.http.post<TokenResponse>(
      `${this.endpoints.gryphline}/user/auth/v1/token_by_email_password`,
      { email, password },
    );
  }

  /**
   * Retrieve basic account metadata for a Gryphline account token.
   */
  async getAccountInfo(token: string): Promise<UserBasicInfo> {
    return this.http.get<UserBasicInfo>(
      `${this.endpoints.gryphline}/user/info/v1/basic?token=${encodeURIComponent(token)}`,
    );
  }

  /**
   * Exchange an account token for an OAuth2 grant code or U8 grant token.
   *
   * @param token - Gryphline account token (`ACCOUNT_TOKEN`).
   * @param long - Pass `true` to request the U8 app grant (`type: 1`), or `false` for SKPort (`type: 0`).
   */
  async grantOAuth2(token: string, long = false): Promise<OAuth2GrantResponse> {
    return this.http.post<OAuth2GrantResponse>(
      `${this.endpoints.gryphline}/user/oauth2/v2/grant`,
      {
        token,
        appCode: long ? OAUTH_APP_CODES.U8 : OAUTH_APP_CODES.SKPORT,
        type: long ? 1 : 0,
      },
    );
  }

  /**
   * Exchange an OAuth2 grant code for SKPort credentials (`cred`, `userId`, and signing `token`).
   */
  async generateCredByCode(code: string): Promise<CredentialResponse> {
    return this.http.post<CredentialResponse>(
      `${this.endpoints.zonai}/web/v1/user/auth/generate_cred_by_code`,
      {
        kind: 1,
        code,
      },
    );
  }

  /**
   * Exchange a U8 OAuth2 grant token and binding UID for a `u8_token`
   * (used for gacha history and gift code redemption).
   */
  async getU8TokenByUid(
    token: string,
    uid: string,
  ): Promise<U8TokenByUidResponse> {
    return this.http.post<U8TokenByUidResponse>(
      `${this.endpoints.binding}/account/binding/v1/u8_token_by_uid`,
      { token, uid },
      {
        headers: {
          accept: "application/json",
          "accept-language": "en-US,en;q=0.9",
          "sk-language": "en",
          "content-type": "application/json",
          origin: "https://game.skport.com",
          referer: "https://game.skport.com/",
          "x-language": "en-us",
        },
      },
    );
  }

  /**
   * Convenience flow: obtain a `u8_token` directly from an `accountToken` and binding `uid`.
   * Throws {@link EndfieldAuthError} if either step fails.
   */
  async generateCredByU8Token(
    accountToken: string,
    uid: string,
  ): Promise<U8Credentials> {
    const grantLongData = await this.grantOAuth2(accountToken, true);
    if (grantLongData.status !== 0) {
      throw new EndfieldAuthError(
        `Failed to grant OAuth2 token: ${grantLongData.msg || `status ${grantLongData.status}`}`,
        {
          code: grantLongData.status,
          endpoint: "/user/oauth2/v2/grant",
          payload: grantLongData,
        },
      );
    }

    if (!grantLongData.data.token) {
      throw new EndfieldAuthError(
        "Failed to get U8 token: missing grant token",
        {
          code: grantLongData.status,
          endpoint: "/user/oauth2/v2/grant",
          payload: grantLongData,
        },
      );
    }

    const credData = await this.getU8TokenByUid(grantLongData.data.token, uid);
    if (credData.status !== 0) {
      throw new EndfieldAuthError(
        `Failed to get U8 token by UID: ${credData.msg || `status ${credData.status}`}`,
        {
          code: credData.status,
          endpoint: "/account/binding/v1/u8_token_by_uid",
          payload: credData,
        },
      );
    }

    return { ...grantLongData.data, ...credData.data };
  }

  /**
   * Refresh SKPort credentials (`cred`, `userId`, signing `token`) from an `accountToken`.
   * Returns `null` if either the OAuth2 grant or SKPort credential exchange returns a non-zero code.
   */
  async refreshCredentials(
    accountToken: string,
    long = false,
  ): Promise<RefreshedCredentials | null> {
    const grantData = await this.grantOAuth2(accountToken, long);
    if (grantData.status !== 0) {
      return null;
    }

    const credData = await this.generateCredByCode(grantData.data.code);
    if (credData.code !== 0) {
      return null;
    }

    return { ...grantData.data, ...credData.data };
  }

  /**
   * Fetch a refreshed `ACCOUNT_TOKEN` via SKPort's cookie store endpoint.
   *
   * @param accountToken - Current Gryphline `ACCOUNT_TOKEN`.
   * @param cred - `SK_OAUTH_CRED_KEY` value.
   * @param hgId - Gryphline user ID (`hgId`).
   */
  async fetchAccountTokenCookie(
    accountToken: string,
    cred: string,
    hgId: string,
  ): Promise<AccountTokenCookieResponse> {
    const cookie = `ACCOUNT_TOKEN=${accountToken}; SK_OAUTH_CRED_KEY=${cred}; HG_INFO_KEY={"hgId":"${hgId}"};`;
    return this.http.get<AccountTokenCookieResponse>(
      `${this.endpoints.webApi}/cookie_store/account_token`,
      {
        headers: {
          Cookie: cookie,
          "Content-Type": "application/json",
        },
      },
    );
  }

  /**
   * Request a short-lived signing token from SKPort's `/web/v1/auth/refresh` endpoint.
   */
  async refreshAccountToken(cred?: string): Promise<AuthRefreshResponse> {
    const path = "/web/v1/auth/refresh";
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, cred ?? "");

    return this.http.get<AuthRefreshResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: {
          ...(cred ? { cred } : {}),
          platform: SKPORT_PLATFORM,
          timestamp,
          vCode: SKPORT_VCODE,
          vname: SKPORT_VNAME,
          sign,
        },
      },
    );
  }

  /**
   * Generate SKPort credentials from a `u8_token` and a refresher signing token.
   */
  async createCredentialsFromU8Token(
    serverId: ServerIdInput,
    u8token: string,
    refresherToken: string,
  ): Promise<CredentialResponse> {
    const path = "/web/v1/user/auth/generate_cred_by_u8token";
    const timestamp = this.timestamp();
    const body = JSON.stringify({
      serverId: serverId.toString(),
      token: u8token,
    });
    const sign = signRequest(path, timestamp, refresherToken, body);

    return this.http.post<CredentialResponse>(
      `${this.endpoints.zonai}${path}`,
      body,
      {
        headers: {
          platform: SKPORT_PLATFORM,
          dId: "",
          sign,
          timestamp,
          vname: SKPORT_VNAME,
        },
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Player Binding & Profile / Endgame
  // ---------------------------------------------------------------------------

  /**
   * Fetch all game accounts/roles bound to the authenticated SKPort user.
   */
  async getPlayerBinding(
    cred: string,
    token: string,
    language?: string,
  ): Promise<PlayerBindingResponse> {
    const path = "/api/v1/game/player/binding";
    const { webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<PlayerBindingResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: this.buildSkportApiHeaders(cred, timestamp, sign, webLocale),
      },
    );
  }

  /**
   * Fetch full Endfield player card detail (profile, operators, weapons, equipment,
   * domains, stamina, spaceship, missions, achievements, and active crisis contracts).
   */
  async fetchCardDetail(
    roleId: string,
    serverId: ServerIdInput,
    userId: string,
    cred: string,
    token: string,
    language?: string,
  ): Promise<CardDetailResponse> {
    const query = `roleId=${encodeURIComponent(roleId)}&serverId=${serverId}&userId=${encodeURIComponent(userId)}`;
    const path = `/api/v1/game/endfield/card/detail?${query}`;
    const { webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<CardDetailResponse>(`${this.endpoints.zonai}${path}`, {
      headers: this.buildSkportApiHeaders(cred, timestamp, sign, webLocale),
    });
  }

  /**
   * Fetch Umbral Monument (`indie-hard`) dungeon records and achievements.
   */
  async fetchIndieHard(
    roleId: string,
    serverId: ServerIdInput,
    userId: string,
    cred: string,
    token: string,
    language?: string,
  ): Promise<IndieHardResponse> {
    const query = `roleId=${encodeURIComponent(roleId)}&serverId=${serverId}&userId=${encodeURIComponent(userId)}`;
    const path = `/api/v1/game/endfield/card/indie-hard?${query}`;
    const { webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<IndieHardResponse>(`${this.endpoints.zonai}${path}`, {
      headers: this.buildSkportApiHeaders(cred, timestamp, sign, webLocale),
    });
  }

  /**
   * Fetch Crisis Contract details, history, indicators, and dungeon info for a given contract ID.
   */
  async fetchCrisisContract(
    roleId: string,
    serverId: ServerIdInput,
    userId: string,
    contractId: string,
    cred: string,
    token: string,
    language?: string,
  ): Promise<CrisisContractResponse> {
    const query = `roleId=${encodeURIComponent(roleId)}&serverId=${serverId}&userId=${encodeURIComponent(userId)}&contractId=${encodeURIComponent(contractId)}`;
    const path = `/api/v1/game/endfield/card/crisis-contract?${query}`;
    const { webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<CrisisContractResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: this.buildSkportApiHeaders(cred, timestamp, sign, webLocale),
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Daily Attendance & Gift Codes
  // ---------------------------------------------------------------------------

  /**
   * Fetch daily check-in attendance calendar and claim status.
   */
  async fetchAttendance(
    roleId: string,
    serverId: ServerIdInput,
    cred: string,
    token: string,
    language?: string,
  ): Promise<AttendanceResponse> {
    const path = "/web/v1/game/endfield/attendance";
    const { apiLanguage } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<AttendanceResponse>(`${this.endpoints.zonai}${path}`, {
      headers: this.buildAttendanceHeaders(
        roleId,
        serverId,
        cred,
        timestamp,
        sign,
        apiLanguage,
      ),
    });
  }

  /**
   * Claim today's daily check-in attendance reward.
   */
  async claimAttendance(
    roleId: string,
    serverId: ServerIdInput,
    cred: string,
    token: string,
    language?: string,
  ): Promise<AttendanceClaimResponse> {
    const path = "/web/v1/game/endfield/attendance";
    const { apiLanguage } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token, "");

    return this.http.post<AttendanceClaimResponse>(
      `${this.endpoints.zonai}${path}`,
      undefined,
      {
        headers: this.buildAttendanceHeaders(
          roleId,
          serverId,
          cred,
          timestamp,
          sign,
          apiLanguage,
        ),
      },
    );
  }

  /**
   * Redeem an Endfield gift/promo code for a player using a `u8_token`.
   */
  async redeemGiftCode(
    code: string,
    u8Token: string,
    serverId: ServerIdInput,
    options?: GiftCodeRedeemOptions,
  ): Promise<GiftCodeRedeemResponse> {
    const payload: GiftCodeRedeemRequest = {
      code,
      token: u8Token,
      serverId: serverId.toString(),
      platform: options?.platform ?? "Windows",
      channelId: options?.channelId ?? "6",
      confirm: options?.confirm ?? false,
    };

    return this.http.post<GiftCodeRedeemResponse>(
      `${this.endpoints.gameHub}/giftcode/api/redeem`,
      payload,
      {
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Bulletins & Official News
  // ---------------------------------------------------------------------------

  /**
   * Fetch the in-game bulletin list from Gryphline Game Hub.
   */
  async fetchBulletinAggregate(
    language?: string,
  ): Promise<BulletinAggregateResponse> {
    const { webLocale } = this.resolveLanguage(language);
    const lang = webLocale.toLowerCase();

    return this.http.get<BulletinAggregateResponse>(
      `${this.endpoints.gameHub}/bulletin/v2/aggregate?lang=${lang}&type=0&code=endfield_U35PW8&hideDetail=1`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          origin: "https://ef-webview.gryphline.com",
          referer: "https://ef-webview.gryphline.com/",
        },
      },
    );
  }

  /**
   * Fetch the full HTML detail for a specific in-game bulletin by `cid`.
   */
  async fetchBulletinDetail(
    cid: string,
    language?: string,
  ): Promise<BulletinDetailResponse> {
    const { webLocale } = this.resolveLanguage(language);
    const lang = webLocale.toLowerCase();

    return this.http.get<BulletinDetailResponse>(
      `${this.endpoints.gameHub}/bulletin/detail/${encodeURIComponent(cid)}?lang=${lang}&code=endfield_U35PW8`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          origin: "https://ef-webview.gryphline.com",
          referer: "https://ef-webview.gryphline.com/",
        },
      },
    );
  }

  /**
   * Fetch official website news bulletins.
   */
  async fetchWebNewsBulletins(
    language?: string,
    page = 1,
    pageSize = 50,
  ): Promise<WebNewsBulletinListResponse> {
    const { webLocale } = this.resolveLanguage(language);
    const lang = webLocale.toLowerCase();

    return this.http.get<WebNewsBulletinListResponse>(
      `${this.endpoints.webNews}/api/bulletin?lang=${lang}&code=arknights_endfield_official&page=${page}&pageSize=${pageSize}`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          origin: "https://endfield.gryphline.com",
          referer: "https://endfield.gryphline.com/",
        },
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Upgrade Calculator & Character Search
  // ---------------------------------------------------------------------------

  /**
   * Fetch upgrade material metadata (names, icons, rarities, EXP values).
   */
  async getMaterialList(
    cred: string,
    token: string,
    roleId: string,
    serverId: ServerIdInput,
    language?: string,
  ): Promise<MaterialListResponse> {
    const path = "/web/v1/game/endfield/calculate/material-list";
    const { apiLanguage, webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<MaterialListResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: this.buildCalculatorHeaders(
          roleId,
          serverId,
          cred,
          timestamp,
          sign,
          apiLanguage,
          webLocale,
        ),
      },
    );
  }

  /**
   * Fetch calculator game data (inventory item counts and owned character progression).
   */
  async getUserGameData(
    cred: string,
    token: string,
    roleId: string,
    serverId: ServerIdInput,
    language?: string,
  ): Promise<UserGameDataResponse> {
    const path = `/web/v1/game/endfield/calculate/user-game-data?roleId=${encodeURIComponent(roleId)}&serverId=${serverId}`;
    const { apiLanguage, webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<UserGameDataResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: this.buildCalculatorHeaders(
          roleId,
          serverId,
          cred,
          timestamp,
          sign,
          apiLanguage,
          webLocale,
        ),
      },
    );
  }

  /**
   * Fetch character/weapon upgrade cost rules for the given IDs.
   */
  async getCalculateRules(
    cred: string,
    token: string,
    charIds: string | readonly string[],
    weaponIds: string | readonly string[],
    language?: string,
  ): Promise<CalculateRulesResponse> {
    const charIdList = Array.isArray(charIds) ? charIds.join(",") : charIds;
    const weaponIdList = Array.isArray(weaponIds)
      ? weaponIds.join(",")
      : weaponIds;
    const path = `/web/v1/game/endfield/calculate/rules?charIds=${charIdList}&weaponIds=${weaponIdList}`;
    const { webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<CalculateRulesResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: {
          cred,
          platform: SKPORT_PLATFORM,
          timestamp,
          sign,
          vName: SKPORT_VNAME,
          "accept-language": webLocale,
        },
      },
    );
  }

  /**
   * Search characters available on the player's account.
   */
  async searchChars(
    cred: string,
    token: string,
    roleId: string,
    serverId: ServerIdInput,
    keyword?: string,
    page?: number,
    pageSize?: number,
    language?: string,
  ): Promise<SearchCharsResponse> {
    const params = new URLSearchParams();
    if (keyword !== undefined) params.set("keyword", keyword);
    if (page !== undefined) params.set("page", String(page));
    if (pageSize !== undefined) params.set("pageSize", String(pageSize));
    const queryString = params.toString();
    const path = `/web/v1/game/endfield/search-chars${queryString ? `?${queryString}` : ""}`;
    const { apiLanguage, webLocale } = this.resolveLanguage(language);
    const timestamp = this.timestamp();
    const sign = signRequest(path, timestamp, token);

    return this.http.get<SearchCharsResponse>(
      `${this.endpoints.zonai}${path}`,
      {
        headers: this.buildCalculatorHeaders(
          roleId,
          serverId,
          cred,
          timestamp,
          sign,
          apiLanguage,
          webLocale,
        ),
      },
    );
  }

  // ---------------------------------------------------------------------------
  // Gacha / Headhunting History
  // ---------------------------------------------------------------------------

  /**
   * Fetch a single page of character headhunting (wish) records.
   */
  async getWishes({
    u8Token,
    serverId,
    poolType = CHARACTER_GACHA_POOL_TYPES.special,
    lang,
    hasMore = false,
    seqId = "",
  }: GetWishesParams): Promise<WishesResponse> {
    const { webLocale } = this.resolveLanguage(lang);
    const localeLower = webLocale.toLowerCase();
    const path = `/api/record/char?lang=${localeLower}&pool_type=${encodeURIComponent(poolType)}&token=${encodeURIComponent(u8Token)}&server_id=${serverId}${hasMore ? `&seq_id=${encodeURIComponent(seqId)}` : ""}`;

    return this.http.get<WishesResponse>(`${this.endpoints.webview}${path}`, {
      headers: {
        accept: "application/json, text/plain, */*",
        "accept-language": webLocale,
        referer: `https://ef-webview.gryphline.com/page/gacha_char?pool_id=special_1_0_3&u8_token=${encodeURIComponent(u8Token)}&platform=Windows&channel=6&subChannel=6&lang=${localeLower}&server=${serverId}`,
        platform: SKPORT_PLATFORM,
        vname: SKPORT_VNAME,
      },
    });
  }

  /**
   * Fetch a single page of weapon supply (wish) records.
   */
  async getWeaponWishes({
    u8Token,
    serverId,
    lang,
    hasMore = false,
    seqId = "",
  }: GetWeaponWishesParams): Promise<WeaponWishesResponse> {
    const { webLocale } = this.resolveLanguage(lang);
    const localeLower = webLocale.toLowerCase();
    const path = `/api/record/weapon?lang=${localeLower}&token=${encodeURIComponent(u8Token)}&server_id=${serverId}${hasMore ? `&seq_id=${encodeURIComponent(seqId)}` : ""}`;

    return this.http.get<WeaponWishesResponse>(
      `${this.endpoints.webview}${path}`,
      {
        headers: {
          accept: "application/json, text/plain, */*",
          "accept-language": webLocale,
          referer: `https://ef-webview.gryphline.com/page/gacha_weapon?pool_id=weponbox_1_0_1&u8_token=${encodeURIComponent(u8Token)}&platform=Windows&channel=6&subChannel=6&lang=${localeLower}&server=${serverId}`,
          platform: SKPORT_PLATFORM,
          vname: SKPORT_VNAME,
        },
      },
    );
  }
}

export function createEndfieldClient(
  options?: EndfieldClientOptions,
): EndfieldClient {
  return new EndfieldClient(options);
}

export const endfieldClient = new EndfieldClient();
