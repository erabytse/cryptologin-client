/**
 * CryptoLogin Client SDK
 * Zero-storage authentication system
 * Copyright (c) 2026 erabytse
 * Licensed under the MIT License
 * @author erabytse
 * @version 1.3.1
 * @license MIT
 */

// Core imports
import { CryptoLoginClient } from './core/client.js';
import {
    deriveUserId,
    computeHmac,
    isValidUserId,
    generateChallenge,
    isEd25519Supported,
    newKdfSaltV3,
    deriveKeyPairV3,
    registrationMessageV3,
    loginMessageV3,
    signV3,
    registrationPayloadV3,
    signLoginV3,
    b64urlEncode,
    V3_KDF_ITERATIONS
} from './core/crypto.js';
import { saveSession, loadSession, clearSession } from './utils/helpers.js'; 
import {
    CryptoLoginError,
    AuthenticationError,
    NetworkError,
    DecryptionError,
    ConfigurationError,
    SessionExpiredError
} from './core/errors.js';

// Re-export tout (Named exports uniquement, c'est le standard moderne)
export {
    CryptoLoginClient,
    deriveUserId,
    computeHmac,
    isValidUserId,
    generateChallenge,
    isEd25519Supported,
    newKdfSaltV3,
    deriveKeyPairV3,
    registrationMessageV3,
    loginMessageV3,
    signV3,
    registrationPayloadV3,
    signLoginV3,
    b64urlEncode,
    V3_KDF_ITERATIONS,
    saveSession,
    loadSession,
    clearSession,
    CryptoLoginError,
    AuthenticationError,
    NetworkError,
    DecryptionError,
    ConfigurationError,
    SessionExpiredError
};

// Version
export const VERSION = '1.3.1';

/**
 * Quick initialization helper
 * @param {Object} config - Configuration object
 * @param {string} config.baseURL - API base URL
 * @param {number} [config.timeout=10000] - Request timeout in ms
 * @returns {CryptoLoginClient}
 */
export function createClient(config) {
    if (!config || !config.baseURL) {
        throw new ConfigurationError('baseURL is required');
    }
    return new CryptoLoginClient(config);
}