# endfield-api

Zero-dependency TypeScript SDK for the **Arknights: Endfield** (Gryphline & SKPort) API.

- **Zero runtime dependencies** — uses native `fetch` and `node:crypto` (Node.js 18+)
- **Dual ESM & CJS** builds with full TypeScript `.d.ts` declarations
- **Two ergonomic layers**:
  - `EndfieldSession` — stateful per-account client that manages credentials, role binding, and `u8_token` derivation automatically
  - `EndfieldClient` — stateless low-level wrapper over every official Gryphline & SKPort endpoint
- **Full endpoint coverage**: Auth/OAuth2, Player Binding, Card Detail, Umbral Monument (`indie-hard`), Crisis Contract, Daily Attendance, Gift Code Redemption, In-Game Bulletins & Web News, Upgrade Calculator & Character Search, and Character/Weapon Gacha History (with pagination & incremental sync)
- **Typed errors** (`EndfieldError`, `EndfieldHttpError`, `EndfieldApiError`, `EndfieldAuthError`, `IncrementalCutoffNotFoundError`)

## Installation

```bash
npm install endfield-api
# or
pnpm add endfield-api
# or
bun add endfield-api
```

## Quick Start

### High-level `EndfieldSession` (recommended)

```ts
import { EndfieldSession, getGiftCodeErrorMessage } from "endfield-api";

// Initialize from a Gryphline ACCOUNT_TOKEN cookie (from skport.com)
const session = await EndfieldSession.fromAccountToken(process.env.ACCOUNT_TOKEN!, {
  language: "en-US",
});

// Profile, operators, weapons, stamina, domains, missions, achievements
const card = await session.getCardDetail();
console.log(card.base.name, `Lv.${card.base.level}`, `Stamina: ${card.dungeon.curStamina}/${card.dungeon.maxStamina}`);

// Daily check-in
const attendance = await session.getAttendance();
if (!attendance.hasToday) {
  await session.claimAttendance();
}

// Umbral Monument & Crisis Contract
const umbral = await session.getIndieHard();
if (card.crisisContract?.[0]) {
  const cc = await session.getCrisisContract(card.crisisContract[0].id);
  console.log(cc.status.name, cc.status.highest);
}

// Gift code redemption (derives & caches u8_token automatically)
const redeem = await session.redeemGiftCode("YOUR_CODE");
if (redeem.code !== 0) {
  console.error(getGiftCodeErrorMessage(redeem.code, redeem.msg));
}

// Paginated wish history across all banners
const wishes = await session.getAllWishes({
  onProgress: (counts) => console.log("Imported:", counts),
});
console.log("Special pulls:", wishes.special.length, "Weapon pulls:", wishes.weapon.length);
```

You can also log in with email and password:

```ts
const session = await EndfieldSession.fromEmailPassword("you@example.com", "password", {
  serverId: 3, // 2 = Asia, 3 = EU/NA (optional; defaults to your chosen role)
});
```

### Low-level `EndfieldClient`

Use `EndfieldClient` directly when managing credentials yourself (e.g., in a Discord bot or multi-user backend):

```ts
import {
  EndfieldClient,
  SERVER_IDS,
  CHARACTER_GACHA_POOL_TYPES,
  fetchCharacterWishHistory,
} from "endfield-api";

const client = new EndfieldClient({
  defaultLanguage: "en-US",
  timeoutMs: 10_000,
});

// 1. Exchange ACCOUNT_TOKEN for SKPort cred + signing token
const creds = await client.refreshCredentials(accountToken);
if (!creds) throw new Error("Invalid or expired accountToken");

// 2. Fetch player binding to get roleId / serverId / uid
const binding = await client.getPlayerBinding(creds.cred, creds.token);
const role = binding.data.list[0]?.bindingList[0]!;

// 3. Fetch player card detail
const card = await client.fetchCardDetail(
  role.roleId,
  role.serverId,
  creds.userId,
  creds.cred,
  creds.token,
);

// 4. Public bulletins & official news (no auth required)
const news = await client.fetchWebNewsBulletins("en-US", 1, 10);
const bulletins = await client.fetchBulletinAggregate("en-US");

// 5. Gacha history pagination from a u8_token
const u8 = await client.generateCredByU8Token(accountToken, role.uid);
const pulls = await fetchCharacterWishHistory(
  client,
  u8.token,
  SERVER_IDS.EU_NA,
  CHARACTER_GACHA_POOL_TYPES.special,
);
```

### Parsing a Gacha Webview URL

```ts
import { endfieldClient, fetchAllWishes, parseGachaUrl } from "endfield-api";

const parsed = parseGachaUrl(webviewUrl);
if (parsed && parsed.serverId !== null) {
  const wishes = await fetchAllWishes(endfieldClient, parsed.u8Token, parsed.serverId);
  console.log(wishes);
}
```

## API Overview

### `EndfieldClient` Methods

| Category | Methods |
| --- | --- |
| **Auth & Tokens** | `tokenByEmailPassword`, `getAccountInfo`, `grantOAuth2`, `generateCredByCode`, `getU8TokenByUid`, `generateCredByU8Token`, `refreshCredentials`, `fetchAccountTokenCookie`, `refreshAccountToken`, `createCredentialsFromU8Token` |
| **Account & Profile** | `getPlayerBinding`, `fetchCardDetail`, `fetchIndieHard`, `fetchCrisisContract` |
| **Attendance & Codes** | `fetchAttendance`, `claimAttendance`, `redeemGiftCode` |
| **Bulletins & News** | `fetchBulletinAggregate`, `fetchBulletinDetail`, `fetchWebNewsBulletins` |
| **Calculator & Search** | `getMaterialList`, `getUserGameData`, `getCalculateRules`, `searchChars` |
| **Gacha / Wishes** | `getWishes`, `getWeaponWishes` |

### Constants & Utilities

- `SERVER_IDS` (`ASIA: 2`, `EU_NA: 3`)
- `CHARACTER_GACHA_POOL_TYPES` (`special`, `standard`, `beginner`, `joint`)
- `GIFT_CODE_ERROR_CODES`, `GIFT_CODE_ERROR_MESSAGES`, `getGiftCodeErrorMessage`
- `fetchCharacterWishHistory`, `fetchWeaponWishHistory`, `fetchAllWishes`, `parseGachaUrl`
- `signRequest`, `resolveApiLanguage`, `resolveWebLocale`

## Error Handling

```ts
import {
  EndfieldApiError,
  EndfieldAuthError,
  EndfieldHttpError,
  IncrementalCutoffNotFoundError,
} from "endfield-api";

try {
  await session.getCardDetail();
} catch (err) {
  if (err instanceof EndfieldHttpError) {
    console.error("HTTP failure:", err.status, err.url);
  } else if (err instanceof EndfieldAuthError) {
    console.error("Auth error:", err.code, err.message);
  } else if (err instanceof EndfieldApiError) {
    console.error("API error:", err.code, err.endpoint, err.message);
  }
}
```

## License

MIT
