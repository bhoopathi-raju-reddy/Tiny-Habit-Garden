import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { securityConfig } from "./securityConfig.js";

type ScryptParameters = {
  N: number;
  r: number;
  p: number;
  keyLength: number;
  maxmem: number;
};

type ParsedPasswordHash = {
  parameters: ScryptParameters;
  salt: Buffer;
  hash: Buffer;
};

const dummySalt = Buffer.from("tiny-habit-dummy-salt");
const dummyHashPromise = deriveKey(
  "tiny-habit-garden-dummy-password",
  dummySalt,
  securityConfig.password.scrypt,
);

function deriveKey(
  password: string,
  salt: Buffer,
  parameters: ScryptParameters,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(
      password,
      salt,
      parameters.keyLength,
      {
        N: parameters.N,
        r: parameters.r,
        p: parameters.p,
        maxmem: parameters.maxmem,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

function parsePasswordHash(encoded: string): ParsedPasswordHash | null {
  const parts = encoded.split("$");
  if (parts.length !== 7 || parts[0] !== "scrypt") return null;

  const N = Number(parts[1]);
  const r = Number(parts[2]);
  const p = Number(parts[3]);
  const salt = Buffer.from(parts[4], "base64url");
  const hash = Buffer.from(parts[5], "base64url");
  const keyLength = Number(parts[6]);

  if (
    !Number.isInteger(N) ||
    N < 16384 ||
    N > 65536 ||
    (N & (N - 1)) !== 0 ||
    !Number.isInteger(r) ||
    r < 1 ||
    r > 16 ||
    !Number.isInteger(p) ||
    p < 1 ||
    p > 4 ||
    salt.length < 16 ||
    salt.length > 64 ||
    keyLength !== hash.length ||
    keyLength < 32 ||
    keyLength > 64
  ) {
    return null;
  }

  return {
    parameters: {
      N,
      r,
      p,
      keyLength,
      maxmem: 128 * N * r + 128 * r * p + 1024 * 1024,
    },
    salt,
    hash,
  };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const parameters = securityConfig.password.scrypt;
  const hash = await deriveKey(password, salt, parameters);
  return [
    "scrypt",
    parameters.N,
    parameters.r,
    parameters.p,
    salt.toString("base64url"),
    hash.toString("base64url"),
    hash.length,
  ].join("$");
}

export async function verifyPassword(
  password: string,
  encodedHash: string | null,
): Promise<boolean> {
  const parsed = encodedHash ? parsePasswordHash(encodedHash) : null;
  if (!parsed) {
    const dummyHash = await dummyHashPromise;
    const comparison = await deriveKey(
      password,
      dummySalt,
      securityConfig.password.scrypt,
    );
    timingSafeEqual(comparison, dummyHash);
    return false;
  }

  const comparison = await deriveKey(password, parsed.salt, parsed.parameters);
  if (comparison.length !== parsed.hash.length) return false;
  return timingSafeEqual(comparison, parsed.hash);
}
