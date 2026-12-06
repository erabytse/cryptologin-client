/**
 * CryptoLogin Client SDK
 * Zero-storage authentication system
 * Copyright (c) 2026 erabytse
 * Licensed under the MIT License
 * @author erabytse
 * @version 1.2.4
 * @license MIT
 * 
 * Cryptographic Operations
 * Uses the browser's Web Crypto API or Node.js crypto module fallback.
 * V2 Flow: HMAC-based Zero-Knowledge Authentication
 */

// Environment-agnostic crypto resolver
const getSubtleCrypto = () => {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
        return globalThis.crypto.subtle;
    }
    if (typeof require !== 'undefined') {
        try {
            return require('crypto').webcrypto.subtle;
        } catch (e) {
            throw new Error('Web Crypto API not available. Use Node.js 19+ or a secure browser context (HTTPS/localhost).');
        }
    }
    throw new Error('Web Crypto API not available in this environment.');
};

const getRandomValues = (array) => {
    if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
        return globalThis.crypto.getRandomValues(array);
    }
    if (typeof require !== 'undefined') {
        return require('crypto').webcrypto.getRandomValues(array);
    }
    throw new Error('Crypto.getRandomValues not available in this environment.');
};

const subtle = getSubtleCrypto();

/**
 * Derive a user_id from the master_secret
 * Uses PBKDF2-SHA512 with 100,000 iterations
 * @param {string} masterSecret - The master secret (minimum 32 characters)
 * @returns {Promise<string>} - user_id (64 hexadecimal characters)
 */
export async function deriveUserId(masterSecret) {
    if (!masterSecret || masterSecret.length < 32) {
        throw new Error('Master secret must be at least 32 characters');
    }
    
    const encoder = new TextEncoder();
    const secretData = encoder.encode(masterSecret);
    const salt = encoder.encode('cryptologin-v2-salt');
    
    try {
        const key = await subtle.importKey(
            'raw',
            secretData,
            { name: 'PBKDF2' },
            false,
            ['deriveBits']
        );
        
        const derivedBits = await subtle.deriveBits(
            {
                name: 'PBKDF2',
                salt: salt,
                iterations: 100000,
                hash: 'SHA-512'
            },
            key,
            256
        );
        
        const hashArray = Array.from(new Uint8Array(derivedBits));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
        throw new Error(`Failed to derive user_id: ${error.message}`);
    }
}

/**
 * Compute HMAC-SHA256 of a challenge using user_id as key
 * This is the cryptographic proof that the client knows the master_secret
 * @param {string} userId - The user_id (used as HMAC key)
 * @param {string} challenge - The challenge to sign
 * @returns {Promise<string>} - HMAC signature (64 hex characters)
 */
export async function computeHmac(userId, challenge) {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(userId);
    const messageData = encoder.encode(challenge);
    
    try {
        const key = await subtle.importKey(
            'raw',
            keyData,
            { name: 'HMAC', hash: 'SHA-256' },
            false,
            ['sign']
        );
        
        const signature = await subtle.sign('HMAC', key, messageData);
        const hashArray = Array.from(new Uint8Array(signature));
        return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
        throw new Error(`Failed to compute HMAC: ${error.message}`);
    }
}

/**
 * Checks whether a user_id is valid (64 hex characters)
 * @param {string} userId - The user_id to be validated
 * @returns {boolean}
 */
export function isValidUserId(userId) {
    return typeof userId === 'string' &&
           userId.length === 64 &&
           /^[0-9a-f]{64}$/i.test(userId);
}

/**
 * Generates a random challenge (for demonstration/testing purposes)
 * @param {number} length - Length in bytes
 * @returns {string} - Hexadecimal Challenge
 */
export function generateChallenge(length = 32) {
    const array = new Uint8Array(length);
    getRandomValues(array);
    return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ============================================================
// V3 (recommended): Ed25519 signatures
// Spec: https://github.com/erabytse/CryptoLogin/blob/main/docs/protocol_v3.md
// ============================================================

export const V3_KDF_ITERATIONS = 600000;
const V3_KDF_DOMAIN = 'cryptologin-v3|';
const V3_REGISTER_DOMAIN = 'cryptologin-v3/register';
const V3_LOGIN_DOMAIN = 'cryptologin-v3/login';
// DER prefix of a PKCS#8 Ed25519 private key; the 32-byte seed follows it.
const PKCS8_ED25519_PREFIX = new Uint8Array([
    0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, 0x70, 0x04, 0x22, 0x04, 0x20
]);

const fromHex = (hex) => {
    if (typeof hex !== 'string' || hex.length % 2 !== 0 || !/^[0-9a-f]*$/.test(hex)) {
        throw new Error('Invalid hexadecimal string');
    }
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.substr(i * 2, 2), 16);
    return out;
};

/**
 * Base64url without padding (RFC 4648 §5)
 * @param {Uint8Array} bytes
 * @returns {string}
 */
export function b64urlEncode(bytes) {
    let binary = '';
    for (const b of bytes) binary += String.fromCharCode(b);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Checks whether the runtime supports Ed25519 in Web Crypto (needed for V3).
 * @returns {Promise<boolean>}
 */
export async function isEd25519Supported() {
    try {
        await subtle.generateKey({ name: 'Ed25519' }, false, ['sign', 'verify']);
        return true;
    } catch (e) {
        return false;
    }
}

/**
 * Random per-user salt (16 bytes, hex), chosen once at registration.
 * @returns {string}
 */
export function newKdfSaltV3() {
    return generateChallenge(16);
}

/**
 * Derive the Ed25519 key pair from the master secret.
 * seed = PBKDF2-HMAC-SHA256(masterSecret, "cryptologin-v3|" || salt, 600000, 32)
 * @param {string} masterSecret - At least 32 characters
 * @param {string} kdfSalt - 32 lowercase hex characters
 * @returns {Promise<{privateKey: CryptoKey, publicKey: string}>} publicKey is base64url
 */
export async function deriveKeyPairV3(masterSecret, kdfSalt) {
    if (!masterSecret || masterSecret.length < 32) {
        throw new Error('Master secret must be at least 32 characters');
    }
    if (typeof kdfSalt !== 'string' || !/^[0-9a-f]{32}$/.test(kdfSalt)) {
        throw new Error('kdf_salt must be 32 lowercase hexadecimal characters');
    }
    const encoder = new TextEncoder();
    const domain = encoder.encode(V3_KDF_DOMAIN);
    const saltBytes = fromHex(kdfSalt);
    const salt = new Uint8Array(domain.length + saltBytes.length);
    salt.set(domain, 0);
    salt.set(saltBytes, domain.length);

    const baseKey = await subtle.importKey('raw', encoder.encode(masterSecret), { name: 'PBKDF2' }, false, ['deriveBits']);
    const seed = new Uint8Array(await subtle.deriveBits(
        { name: 'PBKDF2', salt, iterations: V3_KDF_ITERATIONS, hash: 'SHA-256' },
        baseKey,
        256
    ));

    const pkcs8 = new Uint8Array(PKCS8_ED25519_PREFIX.length + seed.length);
    pkcs8.set(PKCS8_ED25519_PREFIX, 0);
    pkcs8.set(seed, PKCS8_ED25519_PREFIX.length);
    seed.fill(0);

    // Extractable only to read the public part (JWK "x"); the private key never leaves this function's caller.
    const privateKey = await subtle.importKey('pkcs8', pkcs8, { name: 'Ed25519' }, true, ['sign']);
    pkcs8.fill(0);
    const jwk = await subtle.exportKey('jwk', privateKey);
    return { privateKey, publicKey: jwk.x };
}

/**
 * Bytes signed at registration.
 */
export function registrationMessageV3(userId, publicKey, kdfSalt) {
    return new TextEncoder().encode([V3_REGISTER_DOMAIN, userId, publicKey, kdfSalt].join('\n'));
}

/**
 * Bytes signed at login.
 */
export function loginMessageV3(userId, challengeId, challenge) {
    return new TextEncoder().encode([V3_LOGIN_DOMAIN, userId, challengeId, challenge].join('\n'));
}

/**
 * Sign bytes with an Ed25519 private key. Returns base64url.
 * @param {CryptoKey} privateKey
 * @param {Uint8Array} message
 * @returns {Promise<string>}
 */
export async function signV3(privateKey, message) {
    const signature = await subtle.sign({ name: 'Ed25519' }, privateKey, message);
    return b64urlEncode(new Uint8Array(signature));
}

/**
 * Build the body of POST /auth/v3/register. The master secret is not part of it.
 * @param {string} masterSecret
 * @param {string} [kdfSalt] - generated when omitted
 * @returns {Promise<{user_id: string, public_key: string, kdf_salt: string, signature: string}>}
 */
export async function registrationPayloadV3(masterSecret, kdfSalt) {
    const salt = kdfSalt || newKdfSaltV3();
    const userId = await deriveUserId(masterSecret);
    const { privateKey, publicKey } = await deriveKeyPairV3(masterSecret, salt);
    const signature = await signV3(privateKey, registrationMessageV3(userId, publicKey, salt));
    return { user_id: userId, public_key: publicKey, kdf_salt: salt, signature };
}

/**
 * Sign a login challenge (POST /auth/v3/login/verify).
 * @returns {Promise<string>} base64url signature
 */
export async function signLoginV3(masterSecret, kdfSalt, userId, challengeId, challenge) {
    const { privateKey } = await deriveKeyPairV3(masterSecret, kdfSalt);
    return signV3(privateKey, loginMessageV3(userId, challengeId, challenge));
}
