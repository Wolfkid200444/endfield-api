export type ApiLanguageCode =
  | "zh_Hans"
  | "zh_Hant"
  | "de_DE"
  | "en"
  | "es_MX"
  | "fr_FR"
  | "id_ID"
  | "it_IT"
  | "ja"
  | "ko"
  | "pt_BR"
  | "ru_RU"
  | "th_TH"
  | "vi_VN";

export const DEFAULT_API_LANGUAGE: ApiLanguageCode = "en";

export const API_LANGUAGE_TO_WEB_LOCALE: Readonly<
  Record<ApiLanguageCode, string>
> = {
  zh_Hans: "zh-CN",
  zh_Hant: "zh-TW",
  de_DE: "de-DE",
  en: "en-US",
  es_MX: "es-MX",
  fr_FR: "fr-FR",
  id_ID: "id-ID",
  it_IT: "it-IT",
  ja: "ja-JP",
  ko: "ko-KR",
  pt_BR: "pt-BR",
  ru_RU: "ru-RU",
  th_TH: "th-TH",
  vi_VN: "vi-VN",
};

const NORMALIZED_LANGUAGE_TO_API_LANGUAGE: Readonly<
  Record<string, ApiLanguageCode>
> = {
  // Standard BCP-47 locales
  "zh-cn": "zh_Hans",
  "zh-tw": "zh_Hant",
  "en-us": "en",
  "es-es": "es_MX",
  "fr-fr": "fr_FR",
  "id-id": "id_ID",
  "it-it": "it_IT",
  "ja-jp": "ja",
  "ko-kr": "ko",
  "nl-nl": "en",
  "pt-br": "pt_BR",
  "ru-ru": "ru_RU",
  "vi-vn": "vi_VN",
  // Direct SKPort API language inputs
  "zh-hans": "zh_Hans",
  "zh-hant": "zh_Hant",
  "de-de": "de_DE",
  en: "en",
  "es-mx": "es_MX",
  "th-th": "th_TH",
  ja: "ja",
  ko: "ko",
};

function normalizeLanguageInput(language?: string): string {
  return language?.trim().toLowerCase().replace(/_/g, "-") ?? "";
}

/**
 * Resolve an arbitrary locale or SKPort language string (e.g. `"en-US"`, `"ja_JP"`, `"ja"`)
 * into a canonical SKPort `sk-language` API language code.
 */
export function resolveApiLanguage(language?: string): ApiLanguageCode {
  const normalized = normalizeLanguageInput(language);
  return (
    NORMALIZED_LANGUAGE_TO_API_LANGUAGE[normalized] ?? DEFAULT_API_LANGUAGE
  );
}

/**
 * Resolve an arbitrary locale or SKPort language string into a BCP-47 web locale
 * (e.g. `"en-US"`, `"ja-JP"`).
 */
export function resolveWebLocale(language?: string): string {
  return API_LANGUAGE_TO_WEB_LOCALE[resolveApiLanguage(language)];
}
