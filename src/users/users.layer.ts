import { UsersHandlersLive } from "#src/users/infrastructure/http/users.handlers.ts";
import { LogtoUserDirectoryLive } from "#src/users/infrastructure/logto/logto-user.directory.ts";
import { Layer } from "effect";
import { FetchHttpClient } from "effect/http";

export const UsersPortsLive = LogtoUserDirectoryLive.pipe(Layer.provide(FetchHttpClient.layer));

export const UsersLive = UsersHandlersLive.pipe(Layer.provide(UsersPortsLive));
