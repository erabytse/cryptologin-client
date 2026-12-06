# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.3.1] - 2026-12-06

### Documentation

- README rewritten: why use it, V3 usage, error handling, full API table, security notes. The previous
  README described an older protocol and showed outdated method signatures.

## [1.3.0] - 2026-12-06

### Added

- **V3 flow** (requires CryptoLogin server 2.2.0+): `registerV3()`, `loginV3()`, `logoutV3()`.
  The client derives an Ed25519 key pair from the master secret and signs a single-use challenge;
  the server stores the public key only and returns an opaque, revocable bearer token.
- Low-level helpers: `deriveKeyPairV3`, `registrationPayloadV3`, `signLoginV3`, `signV3`,
  `registrationMessageV3`, `loginMessageV3`, `newKdfSaltV3`, `isEd25519Supported`, `b64urlEncode`.
- Cross-language test vectors shared with the Python server (`tests/v3.test.js`).

### Changed

- `login()` no longer prints the challenge and HMAC prefixes to the console.

### Deprecated

- `register()` and `login()` (V2). They keep working against servers that expose the V2 routes.

## [1.0.0] - 2026-06-28

### Added

- Initial release of CryptoLogin Client SDK
- Zero-storage authentication system
- PBKDF2-SHA512 key derivation (100,000 iterations)
- AES-256-GCM challenge decryption
- Session management utilities
- Full TypeScript support
- Comprehensive test suite (15 tests)
- GitHub Actions CI/CD pipeline
