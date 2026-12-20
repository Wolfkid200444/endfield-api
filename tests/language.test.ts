import { describe, expect, it } from "vitest";
import { resolveApiLanguage, resolveWebLocale } from "../src/language.js";

describe("language resolution", () => {
  it("resolves BCP-47 locales and SKPort language codes", () => {
    expect(resolveApiLanguage("en-US")).toBe("en");
    expect(resolveApiLanguage("ja-JP")).toBe("ja");
    expect(resolveApiLanguage("ja")).toBe("ja");
    expect(resolveApiLanguage("zh_Hans")).toBe("zh_Hans");
    expect(resolveApiLanguage("zh-CN")).toBe("zh_Hans");
    expect(resolveApiLanguage("zh-TW")).toBe("zh_Hant");
    expect(resolveApiLanguage("es-ES")).toBe("es_MX");
    expect(resolveApiLanguage("pt_BR")).toBe("pt_BR");
    expect(resolveApiLanguage("th-TH")).toBe("th_TH");
  });

  it("falls back to English for unknown or empty inputs", () => {
    expect(resolveApiLanguage(undefined)).toBe("en");
    expect(resolveApiLanguage("")).toBe("en");
    expect(resolveApiLanguage("xx-YY")).toBe("en");
  });

  it("maps API languages back to canonical web locales", () => {
    expect(resolveWebLocale("en")).toBe("en-US");
    expect(resolveWebLocale("ja")).toBe("ja-JP");
    expect(resolveWebLocale("ko")).toBe("ko-KR");
    expect(resolveWebLocale("zh-cn")).toBe("zh-CN");
    expect(resolveWebLocale("es-es")).toBe("es-MX");
  });
});
