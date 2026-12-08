import { AppConfig } from "#src/_shared/config/app.config.ts";
import { DatabaseLive } from "#src/_shared/database/database.layer.ts";
import { createAdmin } from "#src/auth/application/use-cases/create-admin.use-case.ts";
import { Argon2PasswordHasherLive } from "#src/auth/infrastructure/security/argon2-password.hasher.ts";
import { Email, PhoneNumber } from "#src/users/domain/user.entity.ts";
import { UsersPortsLive } from "#src/users/users.layer.ts";
import { NodeRuntime } from "@effect/platform-node";
import { Effect, Layer, Redacted } from "effect";

const admin = {
  email: Email.make("admin@example.com"),
  firstName: "Admin",
  lastName: "Dev",
  phoneNumber: PhoneNumber.make("0612345678"),
};

const program = createAdmin(admin, Redacted.make("Test1234**")).pipe(
  Effect.tap(() => Effect.logInfo(`Admin created: ${admin.email} / Test1234**`)),
  Effect.catchTag("EmailTakenError", () => Effect.logInfo(`Admin already exists: ${admin.email}`)),
);

program.pipe(
  Effect.provide(
    Layer.mergeAll(UsersPortsLive, Argon2PasswordHasherLive).pipe(
      Layer.provide(DatabaseLive),
      Layer.provide(AppConfig.layer),
    ),
  ),
  NodeRuntime.runMain,
);
