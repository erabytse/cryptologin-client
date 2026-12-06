/**
 * CryptoLogin Client SDK - TypeScript Definitions
 */

export interface CryptoLoginClientOptions {
    baseURL: string;
    timeout?: number;
    onError?: (error: Error) => void;
}

export interface Session {
    sessionId: string;
    userId: string;
    expiresAt: string;
    authenticated: boolean;
}

export interface RegisterResponse {
    success: boolean;
    data?: {
        user_id: string;
    };
    message?: string;
}

export interface LoginInitResponse {
    challenge: string;
    message: string;
}

export interface LoginVerifyResponse {
    authenticated: boolean;
    session_id: string;
    user_id: string;
    expires_at: string;
}

export class CryptoLoginClient {
    constructor(options: CryptoLoginClientOptions);
    
    get isAuthenticated(): boolean;
    get sessionId(): string | null;
    get userId(): string | null;
    
    /** @deprecated V2 has a known weakness. Use registerV3(). */
    register(masterSecret: string, userData?: Record<string, any>): Promise<string>;
    /** @deprecated V2 has a known weakness. Use loginV3(). */
    login(masterSecret: string): Promise<Session>;
    logout(): Promise<void>;

    /** V3 registration (CryptoLogin server >= 2.2.0). */
    registerV3(masterSecret: string): Promise<string>;
    /** V3 login: signs a single-use challenge with Ed25519. */
    loginV3(masterSecret: string): Promise<Session>;
    /** Revokes the current V3 session. */
    logoutV3(): Promise<void>;
}

export function createClient(options: CryptoLoginClientOptions): CryptoLoginClient;

export function deriveUserId(masterSecret: string): Promise<string>;
export function isValidUserId(userId: string): boolean;
export function generateChallenge(length?: number): string;

export function saveSession(session: Session, key?: string): void;
export function loadSession(key?: string): Session | null;
export function clearSession(key?: string): void;
export function isWebCryptoSupported(): boolean;
export function generateId(): string;

export interface RegistrationPayloadV3 {
    user_id: string;
    public_key: string;
    kdf_salt: string;
    signature: string;
}

export const V3_KDF_ITERATIONS: number;
export function isEd25519Supported(): Promise<boolean>;
export function newKdfSaltV3(): string;
export function deriveKeyPairV3(masterSecret: string, kdfSalt: string): Promise<{ privateKey: CryptoKey; publicKey: string }>;
export function registrationMessageV3(userId: string, publicKey: string, kdfSalt: string): Uint8Array;
export function loginMessageV3(userId: string, challengeId: string, challenge: string): Uint8Array;
export function signV3(privateKey: CryptoKey, message: Uint8Array): Promise<string>;
export function registrationPayloadV3(masterSecret: string, kdfSalt?: string): Promise<RegistrationPayloadV3>;
export function signLoginV3(masterSecret: string, kdfSalt: string, userId: string, challengeId: string, challenge: string): Promise<string>;
export function b64urlEncode(bytes: Uint8Array): string;
export function computeHmac(userId: string, challenge: string): Promise<string>;

export const VERSION: string;