# cryptologin-client

[![npm version](https://img.shields.io/npm/v/cryptologin-client.svg)](https://www.npmjs.com/package/cryptologin-client)
[![Tests](https://github.com/erabytse/cryptologin-client/actions/workflows/test.yml/badge.svg)](https://github.com/erabytse/cryptologin-client/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

**Browser SDK for [CryptoLogin](https://github.com/erabytse/CryptoLogin): passwordless login by digital signature.
Your users' secret never leaves the browser, and your server stores public keys only.**

```javascript
import { createClient } from "cryptologin-client";

const auth = createClient({ baseURL: "https://your-api.example.com/api/v1" });

await auth.registerV3(secret);              // sends a public key, never the secret
const session = await auth.loginV3(secret); // signs a one-time challenge
await auth.logoutV3();                      // revokes the token on the server
```

**[▶ Live demo](https://erabytse.github.io/cryptologin-website/#demo)**: watch every request this SDK sends.

<div align="center">
<img src="https://github.com/user-attachments/assets/68e82af9-d4bf-4d77-863a-b2fd38fdf390" width="320" height="170" alt="CryptoLogin"/>
</div>

---

## Why use it

With a password, the server keeps a hash that can be cracked if the database leaks, and usually an
email address too. With CryptoLogin, the browser turns the user's master secret into a key pair and
proves its identity by signing. The server keeps the public key, which cannot be used to log in.

This SDK does the client side of that protocol with the browser's built-in Web Crypto API:

- derives the Ed25519 key pair (PBKDF2-SHA256, 600,000 iterations, per-user salt);
- signs one-time login challenges;
- sends and revokes the session token.

No WebAssembly, no runtime dependency. It computes exactly the same values as the Python client:
both are checked against shared test vectors.

> [!IMPORTANT]
> **No account recovery.** A lost master secret cannot be recovered, by design. CryptoLogin fits users
> who keep secrets in a password manager; it is not a drop-in replacement for "Forgot password".

---

## Install

```bash
npm install cryptologin-client
```

**Server:** a [CryptoLogin](https://github.com/erabytse/CryptoLogin) API, version 2.2.0 or later
(`pip install cryptologin`).

**Runtime:** Ed25519 in Web Crypto: Chrome 137+, Firefox 129+, Safari 17+, Node.js 20+.
Check at runtime with `await isEd25519Supported()`.

---

## Usage

### Register, log in, call your API, log out

```javascript
import { createClient, isEd25519Supported } from "cryptologin-client";

if (!(await isEd25519Supported())) {
  throw new Error("This browser is too old for CryptoLogin");
}

const auth = createClient({ baseURL: "https://your-api.example.com/api/v1" });

// Once per user
const userId = await auth.registerV3(masterSecret);

// Each login
const session = await auth.loginV3(masterSecret);
// { sessionId, userId, expiresAt, authenticated: true }

// Call your own protected endpoints with the bearer token
await fetch("https://your-api.example.com/your-protected-route", {
  headers: { Authorization: `Bearer ${session.sessionId}` },
});

await auth.logoutV3();
```

### Errors

```javascript
import { AuthenticationError, NetworkError } from "cryptologin-client";

try {
  await auth.loginV3(masterSecret);
} catch (error) {
  if (error instanceof AuthenticationError) {
    // Wrong secret, or no account for it (the server does not say which)
  } else if (error instanceof NetworkError && error.statusCode === 429) {
    // Rate limited: wait and retry
  } else if (error instanceof NetworkError && error.statusCode === 409) {
    // registerV3: an account already exists for this secret
  }
}
```

---

## API

### Client

| Member | Description |
| ------ | ----------- |
| `createClient({ baseURL, timeout?, onError? })` | Creates a client. `timeout` in ms (default 10000); `onError(error)` is called on every failed request |
| `registerV3(masterSecret)` → `Promise<string>` | Registers the user; returns the `user_id` |
| `loginV3(masterSecret)` → `Promise<Session>` | Logs in; stores the token in the client |
| `logoutV3()` → `Promise<void>` | Revokes the token on the server and clears it locally |
| `isAuthenticated`, `sessionId`, `userId` | Current state |
| `register()`, `login()`, `logout()` | **Deprecated** V2 flow, kept for compatibility |

### Low-level helpers

For custom flows (the [live demo](https://erabytse.github.io/cryptologin-website/#demo) uses them to show each request):

| Function | Description |
| -------- | ----------- |
| `deriveUserId(masterSecret)` | The 64-hex-character user identifier |
| `newKdfSaltV3()` | Random per-user salt (32 hex characters) |
| `deriveKeyPairV3(masterSecret, kdfSalt)` | `{ privateKey: CryptoKey, publicKey: string }` |
| `registrationPayloadV3(masterSecret, kdfSalt?)` | Body of `POST /auth/v3/register` |
| `signLoginV3(masterSecret, kdfSalt, userId, challengeId, challenge)` | Signature for `POST /auth/v3/login/verify` |
| `registrationMessageV3(...)`, `loginMessageV3(...)`, `signV3(privateKey, message)` | Exact signed messages and signing |
| `isEd25519Supported()` | Feature detection |
| `saveSession(session)`, `loadSession()`, `clearSession()` | Optional `localStorage` helpers |

The exact protocol, with test vectors, is in
[docs/protocol_v3.md](https://github.com/erabytse/CryptoLogin/blob/main/docs/protocol_v3.md).

TypeScript definitions are included.

---

## Security notes

- The master secret is only used inside the browser; requests contain the `user_id`, the public key,
  the salt and signatures.
- Use long random secrets. A leaked public key lets an attacker guess secrets offline, at the cost of
  600,000 PBKDF2 iterations per guess.
- `saveSession()` stores the bearer token in `localStorage`, readable by any script on your page.
  Prefer keeping it in memory if your site loads third-party scripts.
- Not independently audited. Report vulnerabilities privately: see the
  [CryptoLogin security policy](https://github.com/erabytse/CryptoLogin/blob/main/SECURITY.md).

---

## Ecosystem

| Package | Role |
| ------- | ---- |
| **cryptologin-client** | Browser SDK (this package) |
| [cryptologin](https://github.com/erabytse/CryptoLogin) | Login server for FastAPI |
| [flash512-vanguard](https://github.com/erabytse/flash512-vanguard) | Password-based encryption of data at rest (Python) |

---

## Development

```bash
npm ci
npx vitest run      # unit tests, including cross-language V3 test vectors
npm run build       # dist/ (ESM and UMD bundles, type definitions)
```

See [CHANGELOG.md](CHANGELOG.md).

## License

MIT © [erabytse](https://github.com/erabytse)
