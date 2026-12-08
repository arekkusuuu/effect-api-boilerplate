import {
  AdminAuthenticationLive,
  AuthenticationLive,
  OptionalAuthenticationLive,
} from "#src/auth/infrastructure/http/authentication.handler.ts";
import { JoseTokenVerifierLive } from "#src/auth/infrastructure/security/jose-token.verifier.ts";
import { Layer } from "effect";

export const AuthMiddlewareLive = Layer.mergeAll(
  AuthenticationLive,
  AdminAuthenticationLive,
  OptionalAuthenticationLive,
).pipe(Layer.provide(JoseTokenVerifierLive));
