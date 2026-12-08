import { AppConfig } from "#src/_shared/config/app.config.ts";
import { TokenVerifier } from "#src/auth/application/ports/token.verifier.ts";
import { AuthUser } from "#src/auth/domain/auth.entity.ts";
import { UnauthorizedError } from "#src/auth/domain/auth.errors.ts";
import { UserId } from "#src/users/domain/user.entity.ts";
import { Data, Effect, Layer, Redacted } from "effect";
import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from "jose";

// Permission de la ressource API dans Logto, attribuée via un rôle : présente dans le `scope` du token.
export const ADMIN_SCOPE = "admin";

class TokenCheckFailed extends Data.TaggedError("TokenCheckFailed")<{ cause: unknown }> {}

const invalidToken = () => new UnauthorizedError({ message: "Invalid or expired token" });

export const makeJoseTokenVerifier = (
  key: JWTVerifyGetKey,
  options: { readonly issuer: string; readonly audience: string },
) =>
  TokenVerifier.of({
    verify: Effect.fn("TokenVerifier.verify")(function* (token) {
      const { payload } = yield* Effect.tryPromise({
        try: () => jwtVerify(Redacted.value(token), key, options),
        // Token invalide = 401 ; Logto injoignable (JWKS) = panne technique.
        catch: (cause) =>
          cause instanceof errors.JOSEError && !(cause instanceof errors.JWKSTimeout)
            ? invalidToken()
            : new TokenCheckFailed({ cause }),
      }).pipe(Effect.catchTag("TokenCheckFailed", Effect.die));
      if (!payload.sub) return yield* invalidToken();
      const scopes = typeof payload.scope === "string" ? payload.scope.split(" ") : [];
      return new AuthUser({
        id: UserId.make(payload.sub),
        role: scopes.includes(ADMIN_SCOPE) ? "admin" : "user",
      });
    }),
  });

export const JoseTokenVerifierLive = Layer.effect(
  TokenVerifier,
  Effect.gen(function* () {
    const config = yield* AppConfig;
    const issuer = `${config.logtoEndpoint}/oidc`;
    // jose met les clés en cache et les recharge quand un `kid` inconnu apparaît (rotation).
    const jwks = createRemoteJWKSet(new URL(`${issuer}/jwks`));
    return makeJoseTokenVerifier(jwks, { issuer, audience: config.apiAudience });
  }),
);
