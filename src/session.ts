import { EndfieldClient, type EndfieldClientOptions } from "./client.js";
import { CHARACTER_GACHA_POOL_TYPES } from "./constants.js";
import { EndfieldApiError, EndfieldAuthError } from "./errors.js";
import type {
  AttendanceClaimResponse,
  AttendanceData,
  BindingInfo,
  CalculateRulesData,
  CardDetail,
  CrisisContract,
  FetchAllWishesOptions,
  FetchPaginatedWishesOptions,
  GachaPoolType,
  GiftCodeRedeemOptions,
  GiftCodeRedeemResponse,
  IndieHard,
  MaterialListData,
  PlayerBinding,
  SearchCharEntry,
  ServerIdInput,
  UserGameData,
  WishesByBanner,
  WishItem,
} from "./types/index.js";
import {
  fetchAllWishes,
  fetchCharacterWishHistory,
  fetchWeaponWishHistory,
} from "./wishes.js";

export interface EndfieldSessionConfig {
  /** Endfield in-game role ID (UID displayed in game). */
  roleId: string;
  /** Server ID (`2` = Asia, `3` = EU/NA). */
  serverId: ServerIdInput;
  /** SKPort user ID (`userId` from `generateCredByCode`). */
  userId: string;
  /** SKPort credential header (`cred`). */
  cred: string;
  /** SKPort signing token (`token` from `generateCredByCode`). */
  token: string;
  /** Optional Gryphline account token (`ACCOUNT_TOKEN`), enables credential/U8 token refresh. */
  accountToken?: string;
  /** Optional Gryphline account ID (`hgId`). */
  hgId?: string;
  /** Optional binding UID (required to derive a `u8_token` from `accountToken`). */
  uid?: string;
  /** Optional pre-fetched `u8_token` for wishes and gift code redemption. */
  u8Token?: string;
  /** Default language/locale for session requests. */
  language?: string;
  /** Existing `EndfieldClient` instance to reuse. */
  client?: EndfieldClient;
}

export interface EndfieldSessionInitOptions extends EndfieldClientOptions {
  /** Existing `EndfieldClient` instance to reuse instead of creating a new one. */
  client?: EndfieldClient;
  /** Preferred server ID if the account has roles on multiple servers. */
  serverId?: ServerIdInput;
  /** Preferred role ID if the account has multiple roles. */
  roleId?: string;
  /** Default language/locale for session requests. */
  language?: string;
}

function selectEndfieldBinding(
  bindings: PlayerBinding[],
  preferred?: { serverId?: ServerIdInput; roleId?: string },
): {
  uid: string;
  roleId: string;
  serverId: ServerIdInput;
  binding: BindingInfo;
} {
  const endfieldBinding =
    bindings.find((entry) => entry.appCode === "endfield") ?? bindings[0];
  const list = endfieldBinding?.bindingList ?? [];

  if (list.length === 0) {
    throw new EndfieldAuthError(
      "No Endfield game binding found on this account",
      {
        code: -1,
        endpoint: "/api/v1/game/player/binding",
        payload: bindings,
      },
    );
  }

  for (const item of list) {
    if (preferred?.roleId) {
      if (item.roleId === preferred.roleId) {
        return {
          uid: item.uid,
          roleId: item.roleId,
          serverId: item.serverId,
          binding: item,
        };
      }
      const nested = item.roles?.find((r) => r.roleId === preferred.roleId);
      if (nested) {
        return {
          uid: item.uid,
          roleId: nested.roleId,
          serverId: nested.serverId,
          binding: item,
        };
      }
    }

    if (preferred?.serverId !== undefined) {
      if (item.serverId === preferred.serverId) {
        return {
          uid: item.uid,
          roleId: item.roleId,
          serverId: item.serverId,
          binding: item,
        };
      }
      const nested = item.roles?.find((r) => r.serverId === preferred.serverId);
      if (nested) {
        return {
          uid: item.uid,
          roleId: nested.roleId,
          serverId: nested.serverId,
          binding: item,
        };
      }
    }
  }

  const chosen = list.find((item) => item.isChosen) ?? list[0];
  if (!chosen) {
    throw new EndfieldAuthError(
      "No Endfield game binding found on this account",
      {
        code: -1,
        endpoint: "/api/v1/game/player/binding",
        payload: bindings,
      },
    );
  }
  const chosenRole = chosen.roles?.[0];
  return {
    uid: chosen.uid,
    roleId: chosen.roleId || chosenRole?.roleId || "",
    serverId: chosen.serverId || chosenRole?.serverId || 3,
    binding: chosen,
  };
}

function assertSkportOk<
  T extends { code: number; message?: string; msg?: string },
>(response: T, endpoint: string): T {
  if (response.code !== 0) {
    throw new EndfieldApiError(
      response.message ??
        response.msg ??
        `SKPort API error (code ${response.code}) at ${endpoint}`,
      {
        code: response.code,
        endpoint,
        payload: response,
      },
    );
  }
  return response;
}

/**
 * High-level stateful session bound to a single Endfield player account.
 * Manages SKPort signing credentials and `u8_token` derivation automatically.
 */
export class EndfieldSession {
  readonly client: EndfieldClient;
  roleId: string;
  serverId: ServerIdInput;
  userId: string;
  cred: string;
  token: string;
  accountToken: string | undefined;
  hgId: string | undefined;
  uid: string | undefined;
  u8Token: string | undefined;
  language: string | undefined;

  constructor(config: EndfieldSessionConfig) {
    this.client =
      config.client ??
      new EndfieldClient(
        config.language !== undefined
          ? { defaultLanguage: config.language }
          : {},
      );
    this.roleId = config.roleId;
    this.serverId = config.serverId;
    this.userId = config.userId;
    this.cred = config.cred;
    this.token = config.token;
    this.accountToken = config.accountToken;
    this.hgId = config.hgId;
    this.uid = config.uid;
    this.u8Token = config.u8Token;
    this.language = config.language;
  }

  /**
   * Initialize a ready-to-use session from a Gryphline `ACCOUNT_TOKEN`.
   * Exchanges the token for SKPort credentials and discovers the player's Endfield role binding.
   */
  static async fromAccountToken(
    accountToken: string,
    options: EndfieldSessionInitOptions = {},
  ): Promise<EndfieldSession> {
    const client = options.client ?? new EndfieldClient(options);
    const creds = await client.refreshCredentials(accountToken);
    if (!creds) {
      throw new EndfieldAuthError(
        "Failed to exchange accountToken for SKPort credentials",
        {
          code: -1,
          endpoint: "/user/oauth2/v2/grant",
        },
      );
    }

    const bindingRes = await client.getPlayerBinding(
      creds.cred,
      creds.token,
      options.language,
    );
    assertSkportOk(bindingRes, "/api/v1/game/player/binding");

    const selected = selectEndfieldBinding(bindingRes.data.list, {
      ...(options.serverId !== undefined ? { serverId: options.serverId } : {}),
      ...(options.roleId !== undefined ? { roleId: options.roleId } : {}),
    });

    return new EndfieldSession({
      client,
      roleId: selected.roleId,
      serverId: selected.serverId,
      userId: creds.userId,
      cred: creds.cred,
      token: creds.token,
      accountToken,
      ...(creds.hgId !== undefined ? { hgId: creds.hgId } : {}),
      uid: selected.uid,
      ...(options.language !== undefined ? { language: options.language } : {}),
    });
  }

  /**
   * Log in using Gryphline email & password and initialize a ready-to-use session.
   */
  static async fromEmailPassword(
    email: string,
    password: string,
    options: EndfieldSessionInitOptions = {},
  ): Promise<EndfieldSession> {
    const client = options.client ?? new EndfieldClient(options);
    const tokenRes = await client.tokenByEmailPassword(email, password);
    if (tokenRes.status !== 0) {
      throw new EndfieldAuthError(
        tokenRes.msg ||
          `Email/password login failed (status ${tokenRes.status})`,
        {
          code: tokenRes.status,
          endpoint: "/user/auth/v1/token_by_email_password",
          payload: tokenRes,
        },
      );
    }

    const session = await EndfieldSession.fromAccountToken(
      tokenRes.data.token,
      {
        ...options,
        client,
      },
    );
    session.hgId = tokenRes.data.hgId;
    return session;
  }

  /**
   * Re-exchange `accountToken` for fresh SKPort `cred`, `token`, and `userId`.
   */
  async refreshCredentials(): Promise<{
    cred: string;
    token: string;
    userId: string;
  }> {
    if (!this.accountToken) {
      throw new EndfieldAuthError(
        "Cannot refresh credentials without an accountToken",
        {
          code: -1,
          endpoint: "/user/oauth2/v2/grant",
        },
      );
    }

    const creds = await this.client.refreshCredentials(this.accountToken);
    if (!creds) {
      throw new EndfieldAuthError("Failed to refresh SKPort credentials", {
        code: -1,
        endpoint: "/web/v1/user/auth/generate_cred_by_code",
      });
    }

    this.cred = creds.cred;
    this.token = creds.token;
    this.userId = creds.userId;
    if (creds.hgId) {
      this.hgId = creds.hgId;
    }

    return { cred: this.cred, token: this.token, userId: this.userId };
  }

  /**
   * Rotate `accountToken` using SKPort's cookie store endpoint and update `this.accountToken`.
   */
  async refreshAccountTokenCookie(hgId?: string): Promise<string> {
    if (!this.accountToken) {
      throw new EndfieldAuthError(
        "Cannot rotate accountToken without an existing accountToken",
        {
          code: -1,
          endpoint: "/cookie_store/account_token",
        },
      );
    }

    let resolvedHgId = hgId ?? this.hgId;
    if (!resolvedHgId) {
      const info = await this.client.getAccountInfo(this.accountToken);
      if (info.status !== 0) {
        throw new EndfieldAuthError(
          info.msg || `Failed to load account info (status ${info.status})`,
          {
            code: info.status,
            endpoint: "/user/info/v1/basic",
            payload: info,
          },
        );
      }
      resolvedHgId = info.data.hgId;
      this.hgId = resolvedHgId;
    }

    const res = await this.client.fetchAccountTokenCookie(
      this.accountToken,
      this.token,
      resolvedHgId,
    );
    assertSkportOk(res, "/cookie_store/account_token");
    this.accountToken = res.data.content;
    return this.accountToken;
  }

  /**
   * Resolve and cache a `u8_token` (required for wishes and gift code redemption).
   */
  async getU8Token(forceRefresh = false): Promise<string> {
    if (!forceRefresh && this.u8Token) {
      return this.u8Token;
    }

    if (!this.accountToken) {
      throw new EndfieldAuthError(
        "No u8Token available and no accountToken set to derive one",
        {
          code: -1,
          endpoint: "/account/binding/v1/u8_token_by_uid",
        },
      );
    }

    let uid = this.uid;
    if (!uid) {
      const bindings = await this.getPlayerBinding();
      const selected = selectEndfieldBinding(bindings, {
        roleId: this.roleId,
        serverId: this.serverId,
      });
      uid = selected.uid;
      this.uid = uid;
    }

    const u8Creds = await this.client.generateCredByU8Token(
      this.accountToken,
      uid,
    );
    this.u8Token = u8Creds.token;
    return this.u8Token;
  }

  async getPlayerBinding(language?: string): Promise<PlayerBinding[]> {
    const res = await this.client.getPlayerBinding(
      this.cred,
      this.token,
      language ?? this.language,
    );
    return assertSkportOk(res, "/api/v1/game/player/binding").data.list;
  }

  async getCardDetail(language?: string): Promise<CardDetail> {
    const res = await this.client.fetchCardDetail(
      this.roleId,
      this.serverId,
      this.userId,
      this.cred,
      this.token,
      language ?? this.language,
    );
    return assertSkportOk(res, "/api/v1/game/endfield/card/detail").data.detail;
  }

  async getIndieHard(language?: string): Promise<IndieHard> {
    const res = await this.client.fetchIndieHard(
      this.roleId,
      this.serverId,
      this.userId,
      this.cred,
      this.token,
      language ?? this.language,
    );
    return assertSkportOk(res, "/api/v1/game/endfield/card/indie-hard").data
      .indieHard;
  }

  async getCrisisContract(
    contractId: string,
    language?: string,
  ): Promise<CrisisContract> {
    const res = await this.client.fetchCrisisContract(
      this.roleId,
      this.serverId,
      this.userId,
      contractId,
      this.cred,
      this.token,
      language ?? this.language,
    );
    return assertSkportOk(res, "/api/v1/game/endfield/card/crisis-contract")
      .data.crisisContract;
  }

  async getAttendance(language?: string): Promise<AttendanceData> {
    const res = await this.client.fetchAttendance(
      this.roleId,
      this.serverId,
      this.cred,
      this.token,
      language ?? this.language,
    );
    return assertSkportOk(res, "/web/v1/game/endfield/attendance").data;
  }

  async claimAttendance(language?: string): Promise<AttendanceClaimResponse> {
    return this.client.claimAttendance(
      this.roleId,
      this.serverId,
      this.cred,
      this.token,
      language ?? this.language,
    );
  }

  async redeemGiftCode(
    code: string,
    options?: GiftCodeRedeemOptions,
  ): Promise<GiftCodeRedeemResponse> {
    const u8Token = await this.getU8Token();
    return this.client.redeemGiftCode(code, u8Token, this.serverId, options);
  }

  async getMaterialList(language?: string): Promise<MaterialListData> {
    const res = await this.client.getMaterialList(
      this.cred,
      this.token,
      this.roleId,
      this.serverId,
      language ?? this.language,
    );
    return assertSkportOk(res, "/web/v1/game/endfield/calculate/material-list")
      .data;
  }

  async getUserGameData(language?: string): Promise<UserGameData> {
    const res = await this.client.getUserGameData(
      this.cred,
      this.token,
      this.roleId,
      this.serverId,
      language ?? this.language,
    );
    return assertSkportOk(res, "/web/v1/game/endfield/calculate/user-game-data")
      .data.userGameData;
  }

  async getCalculateRules(
    charIds: string | readonly string[],
    weaponIds: string | readonly string[],
    language?: string,
  ): Promise<CalculateRulesData> {
    const res = await this.client.getCalculateRules(
      this.cred,
      this.token,
      charIds,
      weaponIds,
      language ?? this.language,
    );
    return assertSkportOk(res, "/web/v1/game/endfield/calculate/rules").data;
  }

  async searchChars(options?: {
    keyword?: string;
    page?: number;
    pageSize?: number;
    language?: string;
  }): Promise<SearchCharEntry[]> {
    const res = await this.client.searchChars(
      this.cred,
      this.token,
      this.roleId,
      this.serverId,
      options?.keyword,
      options?.page,
      options?.pageSize,
      options?.language ?? this.language,
    );
    return assertSkportOk(res, "/web/v1/game/endfield/search-chars").data.chars;
  }

  async getCharacterWishes(
    poolType: GachaPoolType = CHARACTER_GACHA_POOL_TYPES.special,
    options?: FetchPaginatedWishesOptions,
  ): Promise<WishItem[]> {
    const u8Token = await this.getU8Token();
    const lang = options?.lang ?? this.language;
    return fetchCharacterWishHistory(
      this.client,
      u8Token,
      this.serverId,
      poolType,
      {
        ...options,
        ...(lang !== undefined ? { lang } : {}),
      },
    );
  }

  async getWeaponWishes(
    options?: FetchPaginatedWishesOptions,
  ): Promise<WishItem[]> {
    const u8Token = await this.getU8Token();
    const lang = options?.lang ?? this.language;
    return fetchWeaponWishHistory(this.client, u8Token, this.serverId, {
      ...options,
      ...(lang !== undefined ? { lang } : {}),
    });
  }

  async getAllWishes(options?: FetchAllWishesOptions): Promise<WishesByBanner> {
    const u8Token = await this.getU8Token();
    const lang = options?.lang ?? this.language;
    return fetchAllWishes(this.client, u8Token, this.serverId, {
      ...options,
      ...(lang !== undefined ? { lang } : {}),
    });
  }
}
