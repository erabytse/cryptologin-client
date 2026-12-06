import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  deriveUserId,
  deriveKeyPairV3,
  signLoginV3,
  registrationPayloadV3,
  registrationMessageV3,
  loginMessageV3,
  isEd25519Supported,
  newKdfSaltV3,
} from '../src/core/crypto.js';
import { CryptoLoginClient } from '../src/core/client.js';

// Pinned vectors shared with the Python server
// (CryptoLogin: tests/unit/core/test_protocol_v3_vectors.py, docs/protocol_v3.md).
const SECRET = 'test-vector-master-secret-0123456789abcdef';
const SALT = '000102030405060708090a0b0c0d0e0f';
const EXPECTED_USER_ID = 'b4462513d4e892b3a4bf68d291cba3fd46c2ef054138be4737612f4f3fdd1957';
const EXPECTED_PUBLIC_KEY = '9ik1VkpMJPT22qh7greHW3EP9i0lEBaqwFQvV4SmiUA';
const EXPECTED_LOGIN_SIGNATURE =
  'Rj9-4MBpQMum49IFrCd4UHOlPu7UkNWHyBtkUWv-eAeTRcfLBjh0JUzIBNIHGPSSpEuRFak6e8iEvmvqk1rFDA';

// Ed25519 in Web Crypto needs Node >= 20 (or a recent browser). Skip V3 tests elsewhere.
const ed25519 = await isEd25519Supported();
const describeV3 = ed25519 ? describe : describe.skip;

describeV3('V3 protocol (cross-language test vectors)', () => {
  it('derives the same user_id as the Python server', async () => {
    expect(await deriveUserId(SECRET)).toBe(EXPECTED_USER_ID);
  });

  it('derives the same Ed25519 public key as the Python server', async () => {
    const { publicKey } = await deriveKeyPairV3(SECRET, SALT);
    expect(publicKey).toBe(EXPECTED_PUBLIC_KEY);
  }, 20000);

  it('produces the same login signature as the Python server', async () => {
    const signature = await signLoginV3(SECRET, SALT, EXPECTED_USER_ID, 'challenge-id-0001', '00'.repeat(32));
    expect(signature).toBe(EXPECTED_LOGIN_SIGNATURE);
  }, 20000);

  it('builds the exact signed messages of the spec', () => {
    const dec = new TextDecoder();
    expect(dec.decode(registrationMessageV3('u', 'k', 's'))).toBe('cryptologin-v3/register\nu\nk\ns');
    expect(dec.decode(loginMessageV3('u', 'c', 'x'))).toBe('cryptologin-v3/login\nu\nc\nx');
  });

  it('registration payload never contains the master secret', async () => {
    const payload = await registrationPayloadV3(SECRET, SALT);
    expect(JSON.stringify(payload)).not.toContain(SECRET);
    expect(payload.public_key).toBe(EXPECTED_PUBLIC_KEY);
  }, 20000);

  it('rejects bad inputs', async () => {
    await expect(deriveKeyPairV3('short', SALT)).rejects.toThrow();
    await expect(deriveKeyPairV3(SECRET, 'XYZ')).rejects.toThrow();
    expect(newKdfSaltV3()).toMatch(/^[0-9a-f]{32}$/);
  });
});

describeV3('CryptoLoginClient V3', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('runs the register / login / logout flow against the V3 endpoints', async () => {
    const calls = [];
    vi.stubGlobal('fetch', vi.fn(async (url, config) => {
      const body = config.body ? JSON.parse(config.body) : {};
      calls.push({ url, body, headers: config.headers });
      const reply = (data) => ({ ok: true, status: 200, json: async () => data });
      if (url.endsWith('/auth/v3/register')) return reply({ message: 'ok', data: { user_id: body.user_id } });
      if (url.endsWith('/auth/v3/login/init')) {
        return reply({ challenge_id: 'cid', challenge: 'ab'.repeat(32), kdf_salt: SALT, expires_at: new Date(Date.now() + 60000).toISOString() });
      }
      if (url.endsWith('/auth/v3/login/verify')) {
        return reply({ access_token: 'opaque-token', token_type: 'bearer', user_id: body.user_id, expires_at: new Date(Date.now() + 3600000).toISOString() });
      }
      if (url.endsWith('/auth/v3/logout')) return reply({ message: 'Logged out successfully' });
      return { ok: false, status: 404, json: async () => ({ detail: 'not found' }) };
    }));

    const client = new CryptoLoginClient({ baseURL: 'http://localhost:8000/api/v1' });
    const userId = await client.registerV3(SECRET);
    expect(userId).toBe(EXPECTED_USER_ID);
    expect(calls[0].body).not.toHaveProperty('master_secret');

    const session = await client.loginV3(SECRET);
    expect(session.sessionId).toBe('opaque-token');
    expect(client.isAuthenticated).toBe(true);
    const verifyCall = calls.find((c) => c.url.endsWith('/auth/v3/login/verify'));
    expect(verifyCall.body.signature).toHaveLength(86);
    expect(JSON.stringify(calls)).not.toContain(SECRET);

    await client.logoutV3();
    const logoutCall = calls.find((c) => c.url.endsWith('/auth/v3/logout'));
    expect(logoutCall.headers.Authorization).toBe('Bearer opaque-token');
    expect(client.isAuthenticated).toBe(false);
  }, 30000);
});
