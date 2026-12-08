import {
  ADMIN_SCOPE,
  makeJoseTokenVerifier,
} from "#src/auth/infrastructure/security/jose-token.verifier.ts";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Redacted } from "effect";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWTPayload } from "jose";

const issuer = "http://logto.test/oidc";
const audience = "http://api.test";
const { privateKey, publicKey } = await generateKeyPair("ES384");
const verifier = makeJoseTokenVerifier(
  createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), alg: "ES384" }] }),
  { issuer, audience },
);

const sign = (claims: JWTPayload, aud = audience) =>
  new SignJWT(claims)
    .setProtectedHeader({ alg: "ES384" })
    .setIssuer(issuer)
    .setAudience(aud)
    .setExpirationTime("5m")
    .sign(privateKey);

const verify = (token: string) => verifier.verify(Redacted.make(token));

describe("jose token verifier", () => {
  it.effect("reads the user id and role from the token", () =>
    Effect.gen(function* () {
      const user = yield* verify(yield* Effect.promise(() => sign({ sub: "u1", scope: "read" })));
      const admin = yield* verify(
        yield* Effect.promise(() => sign({ sub: "u2", scope: `read ${ADMIN_SCOPE}` })),
      );
      expect([user.id, user.role]).toEqual(["u1", "user"]);
      expect(admin.role).toBe("admin");
    }),
  );

  it.effect("rejects a wrong audience, a missing sub and garbage", () =>
    Effect.gen(function* () {
      const tokens = [
        yield* Effect.promise(() => sign({ sub: "u1" }, "http://other.test")),
        yield* Effect.promise(() => sign({})),
        "not-a-jwt",
      ];
      for (const token of tokens) {
        expect((yield* Effect.flip(verify(token)))._tag).toBe("UnauthorizedError");
      }
    }),
  );
});
