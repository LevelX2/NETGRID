import { scrypt } from "node:crypto";

export type PasswordKdfParameters = {
  keyLength: number;
  cost: number;
  blockSize: number;
  parallelization: number;
  maxMemory: number;
};

export const DEFAULT_PASSWORD_KDF: PasswordKdfParameters = {
  keyLength: 64,
  cost: 131_072,
  blockSize: 8,
  parallelization: 1,
  maxMemory: 192 * 1024 * 1024,
};

export function derivePassword(
  password: string,
  salt: string,
  parameters: PasswordKdfParameters,
): Promise<Buffer> {
  return new Promise((resolvePromise, reject) => {
    scrypt(
      password,
      Buffer.from(salt, "base64url"),
      parameters.keyLength,
      {
        N: parameters.cost,
        r: parameters.blockSize,
        p: parameters.parallelization,
        maxmem: parameters.maxMemory,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolvePromise(derivedKey);
      },
    );
  });
}
