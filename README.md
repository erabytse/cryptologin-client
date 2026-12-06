# CryptoLogin Client SDK

[![npm version](https://img.shields.io/npm/v/cryptologin-client.svg)](https://www.npmjs.com/package/cryptologin-client)
[![Tests](https://github.com/erabytse/cryptologin-client/actions/workflows/test.yml/badge.svg)](https://github.com/erabytse/cryptologin-client/actions/workflows/test.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Bundle Size](https://img.shields.io/bundlephobia/min/cryptologin-client)](https://bundlephobia.com/package/cryptologin-client)
[![npm downloads](https://img.shields.io/npm/dm/cryptologin-client.svg)](https://www.npmjs.com/package/cryptologin-client)



**Client SDK for [CryptoLogin](https://github.com/erabytse/CryptoLogin): passwordless login where the server stores public keys only.**

> [!WARNING]
> **Use the V3 methods** (`registerV3`, `loginV3`, `logoutV3`), available since **1.3.0** and supported by
> the CryptoLogin server **2.2.0+**. The V2 methods (`register`, `login`) have a known weakness and are
> deprecated: see the server's [SECURITY.md](https://github.com/erabytse/CryptoLogin/blob/main/SECURITY.md).

<div align="center">

<img src="https://github.com/user-attachments/assets/68e82af9-d4bf-4d77-863a-b2fd38fdf390" width="320" height="170" alt="CryptoLogin"/>

</div>

### 🚀 Quick Start (V3)

```bash
npm install cryptologin-client
```

```javascript
import { createClient } from "cryptologin-client";

const client = createClient({ baseURL: "https://your-api.com/api/v1" });
const secret = "your-master-secret-at-least-32-characters";

// Register: sends user_id, Ed25519 public key, salt and a signature. Never the secret.
await client.registerV3(secret);

// Login: signs a single-use challenge, receives an opaque bearer token.
const session = await client.loginV3(secret);
console.log("Authenticated:", session.authenticated);

// Logout: revokes the token on the server.
await client.logoutV3();
```

**How V3 works.** The SDK derives an Ed25519 key pair from the master secret with PBKDF2-HMAC-SHA256
(600,000 iterations, per-user salt), entirely in the browser's Web Crypto API. The server keeps only the
public key, so a copy of its database does not let anyone log in. Full specification:
[protocol_v3.md](https://github.com/erabytse/CryptoLogin/blob/main/docs/protocol_v3.md).

**Requirements for V3.** Ed25519 in Web Crypto: Node.js 20+, Chrome 137+, Firefox 129+, Safari 17+.
Check at runtime with `await isEd25519Supported()`.

## 🔒 Security Model

| Feature                | Traditional Auth    | CryptoLogin          |
| ---------------------- | ------------------- | -------------------- |
| Password storage       | Hashed on server    | Never stored         |
| Database breach impact | Credentials exposed | Nothing to steal     |
| "Forgot Password"      | Email reset         | Impossible by design |
| User sovereignty       | Low                 | Absolute             |

CryptoLogin uses a **Zero-Storage Authentication** model:

1. **Client-side derivation**: The `user_id` is derived from `master_secret` using PBKDF2-SHA512 (100,000 iterations)
2. **Challenge-Response**: Server generates encrypted challenges using AES-256-GCM
3. **Local decryption**: Client decrypts challenges locally - `master_secret` NEVER leaves the browser
4. **No server secrets**: Server stores only encrypted tokens, not passwords or secrets

### Cryptographic Standards

- **Key Derivation**: PBKDF2-SHA512 (100,000 iterations)
- **Encryption**: AES-256-GCM
- **Hashing**: SHA-256

## ⚠️ Important Trade-offs

**CryptoLogin is NOT for everyone:**

- ❌ No "Forgot Password" flow (server knows nothing)
- ❌ If user loses `master_secret`, account is permanently locked
- ✅ Absolute data sovereignty
- ✅ Zero server-side secrets to steal
- ✅ Immune to database breaches

**This is a deliberate design choice, not a bug.**

## Features

- 🔐 **Passwordless Authentication** - No email, no password required
- 🛡️ **Zero-Knowledge-Inspired** - Your secret never leaves your browser
- ⚡ **Web Crypto API** - Uses native browser cryptography
- 📦 **Lightweight** - ~3KB minified
- 🔧 **TypeScript Support** - Full type definitions included
- 🌐 **Universal** - Works in browsers and Node.js

## Installation

```bash
npm install cryptologin-client
# or
yarn add cryptologin-client
# or
pnpm add cryptologin-client
```

---

📖 API Documentation

**API Reference**

| Option  | Type     | Default  | Description              |
| ------- | -------- | -------- | ------------------------ |
| baseURL | string   | Required | Your CryptoLogin API URL |
| timeout | number   | 10000    | Timeout in milliseconds  |
| onError | function | null     | Error callback           |

---

> **createClient(options)**
>
> > Creates a new CryptoLogin client.

```javascript
const client = createClient({
  baseURL: "https://api.example.com/v1", // Required
  timeout: 30000, // Optional, default: 30000ms
});
```

> **deriveUserId(masterSecret)**
>
> > Derives a unique user ID from the master secret. Minimum 32 characters required.

```javascript
const userId = await deriveUserId("my-super-secret-passphrase-1234567890");
// Returns: 64-character hex string
```

> **client.register(userId)**
>
> > Registers a new user with the server.

```javascript
const result = await client.register(userId);
// Returns: { success: true, userId: '...' }
});
```

> **client.login(userId, masterSecret)**
>
> > Authenticates the user using challenge-response.

```javascript
const session = await client.login(userId, masterSecret);
// Returns: { authenticated: true, sessionId: '...' }
```

> **client.logout()**
>
> > Logs out the current user.

```javascript
await client.logout();
```

**Session Management**

```javascript
import { saveSession, loadSession, clearSession } from "cryptologin-client";

// Save session after login
saveSession(session);

// Load existing session
const session = loadSession();

// Clear session (logout)
clearSession();
```

---

🧪 **Development & Testing**

```bash
# Install dependencies
npm install

# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Watch mode
npm test -- --watch
```

📦 **Publishing**

```bash
npm version patch  # or minor/major
npm publish
```

---

**🤝 Contributing**

Contributions are welcome! Please read our Contributing Guide for details.

---

## 📄 License

MIT © [erabytse](https://github.com/erabytse)

---

## Author

[**erabytse**](https://github.com/erabytse)

---

## 🔗 Links

. [Server SDK (Python): cryptologin on PyPI](https://pypi.org/project/cryptologin/)

. [CryptoLogin GitHub](https://github.com/erabytse/CryptoLogin)

. [Live Demo](https://erabytse.github.io/cryptologin-website/)

. [Website: cryptologin-website](https://erabytse.github.io/cryptologin-website/)

. [PyPI Package](https://pypi.org/project/cryptologin/)

---

<div align="center">
Built with ❤️ by <b>erabytse</b>

Reinventing Authentication. One Secret at a Time.

A quiet rebellion against digital waste.

</div>
