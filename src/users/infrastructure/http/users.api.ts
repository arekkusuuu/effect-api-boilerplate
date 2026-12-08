import { Auth } from "#src/auth/infrastructure/http/authentication.middleware.ts";
import { UserNotFoundError } from "#src/users/domain/user.errors.ts";
import { UpdateMeDto } from "#src/users/infrastructure/http/dtos/requests/update-me.dto.ts";
import { GetUserDto } from "#src/users/infrastructure/http/dtos/responses/get-user.dto.ts";
import { HttpApiEndpoint, HttpApiGroup, OpenApi } from "effect/http-api";

export class UsersApi extends HttpApiGroup.make("users")
  .add(
    HttpApiEndpoint.get("me", "/me", { success: GetUserDto, error: UserNotFoundError })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Current user"),
    HttpApiEndpoint.patch("updateMe", "/me", {
      payload: UpdateMeDto,
      success: GetUserDto,
      error: UserNotFoundError,
    })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Update current user custom data"),
  )
  .prefix("/users") {}
