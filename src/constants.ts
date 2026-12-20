export const API_ENDPOINTS = {
  GRYPHLINE: "https://as.gryphline.com",
  ZONAI: "https://zonai.skport.com",
  GAME_HUB: "https://game-hub.gryphline.com",
  WEBVIEW: "https://ef-webview.gryphline.com",
  WEB_NEWS: "https://web-news.gryphline.com",
  WEB_API: "https://web-api.skport.com",
  BINDING: "https://binding-api-account-prod.gryphline.com",
} as const;

export const OAUTH_APP_CODES = {
  /** Standard SKPort OAuth2 app code (type: 0). */
  SKPORT: "6eb76d4e13aa36e6",
  /** Long-lived / U8 OAuth2 app code (type: 1). */
  U8: "3dacefa138426cfe",
} as const;

export const SERVER_IDS = {
  ASIA: 2,
  EU_NA: 3,
} as const;

export const CHARACTER_GACHA_POOL_TYPES = {
  special: "E_CharacterGachaPoolType_Special",
  standard: "E_CharacterGachaPoolType_Standard",
  beginner: "E_CharacterGachaPoolType_Beginner",
  joint: "E_CharacterGachaPoolType_Joint",
} as const;

export const GIFT_CODE_ERROR_CODES = {
  INVALID_CODE: 11000,
  CONFIRMATION_REQUIRED: 11002,
  INVALID_CODE_FORMAT: 11003,
  EXPIRED: 11004,
  ALREADY_USED: 11005,
  NOT_FOUND: 11006,
  INACTIVE: 11007,
  INVALID_CHANNEL: 11008,
  INVALID_PLATFORM: 11009,
  ALREADY_REDEEMED: 11010,
  NOT_ELIGIBLE: 12001,
  REQUIREMENTS_NOT_MET: 12003,
  REQUIREMENTS_NOT_MET_ALT: 12004,
  LIMIT_REACHED: 13001,
  TOO_FREQUENT: 15001,
} as const;

export const GIFT_CODE_ERROR_MESSAGES: Readonly<Record<number, string>> = {
  11000: "Invalid redemption code.",
  11002:
    "This code requires an additional confirmation flow before redemption.",
  11003: "Invalid redemption code.",
  11004: "This code has expired.",
  11005: "This code has already been used.",
  11006: "Invalid redemption code.",
  11007: "Invalid redemption code.",
  11008: "This code is not valid for your channel.",
  11009: "This code is not valid for your platform.",
  11010: "You have already redeemed this code.",
  12001: "Your account or role is not eligible for this code.",
  12003: "You do not meet the redemption requirements for this code.",
  12004: "You do not meet the redemption requirements for this code.",
  13001: "Redemption limit reached for this code.",
  15001: "You are redeeming too frequently. Please try again shortly.",
};

/**
 * Translate a Gryphline gift code redemption error code into a human-readable message.
 */
export function getGiftCodeErrorMessage(
  code: number,
  fallbackMessage?: string,
): string {
  return (
    GIFT_CODE_ERROR_MESSAGES[code] ??
    fallbackMessage ??
    `Gift code redemption failed with error code ${code}.`
  );
}
