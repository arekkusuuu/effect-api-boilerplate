import { TokenVerifier } from "#src/auth/application/ports/token.verifier.ts";
import { ForbiddenError } from "#src/auth/domain/auth.errors.ts";
import {
  AdminAuth,
  Auth,
  CurrentUser,
  MaybeCurrentUser,
  OptionalAuth,
} from "#src/auth/infrastructure/http/authentication.middleware.ts";
import { Effect, Layer, Option, Redacted } from "effect";

export const AuthenticationLive = Layer.effect(
  Auth,
  Effect.gen(function* () {
    const verifier = yield* TokenVerifier;
    return Auth.of({
      bearer: Effect.fn("Auth.bearer")(function* (httpEffect, { credential }) {
        const user = yield* verifier.verify(credential);
        return yield* Effect.provideService(httpEffect, CurrentUser, user);
      }),
    });
  }),
);

export const AdminAuthenticationLive = Layer.effect(
  AdminAuth,
  Effect.gen(function* () {
    const verifier = yield* TokenVerifier;
    return AdminAuth.of({
      bearer: Effect.fn("AdminAuth.bearer")(function* (httpEffect, { credential }) {
        const user = yield* verifier.verify(credential);
        if (user.role !== "admin") {
          return yield* new ForbiddenError({ message: "Insufficient role" });
        }
        return yield* Effect.provideService(httpEffect, CurrentUser, user);
      }),
    });
  }),
);

export const OptionalAuthenticationLive = Layer.effect(
  OptionalAuth,
  Effect.gen(function* () {
    const verifier = yield* TokenVerifier;
    return OptionalAuth.of({
      bearer: Effect.fn("OptionalAuth.bearer")(function* (httpEffect, { credential }) {
        // Sans en-tête Authorization, Effect passe un credential vide.
        const user =
          Redacted.value(credential) === ""
            ? Option.none()
            : Option.some(yield* verifier.verify(credential));
        return yield* Effect.provideService(httpEffect, MaybeCurrentUser, user);
      }),
    });
  }),
);
