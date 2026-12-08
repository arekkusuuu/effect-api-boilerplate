import { Auth } from "#src/auth/infrastructure/http/authentication.middleware.ts";
import { ForbiddenError } from "#src/auth/domain/auth.errors.ts";
import { PostId } from "#src/posts/domain/post.entity.ts";
import { PostNotFoundError } from "#src/posts/domain/post.errors.ts";
import { CreatePostDto } from "#src/posts/infrastructure/http/dtos/requests/create-post.dto.ts";
import { UpdatePostDto } from "#src/posts/infrastructure/http/dtos/requests/update-post.dto.ts";
import { GetPostDto } from "#src/posts/infrastructure/http/dtos/responses/get-post.dto.ts";
import { Schema } from "effect";
import { HttpApiEndpoint, HttpApiGroup, HttpApiSchema, OpenApi } from "effect/http-api";

export class PostsApi extends HttpApiGroup.make("posts")
  .add(
    HttpApiEndpoint.get("findAll", "/", {
      success: Schema.Array(GetPostDto),
    }).annotate(OpenApi.Summary, "Get all posts, newest first"),
    HttpApiEndpoint.get("findById", "/:id", {
      params: { id: PostId },
      success: GetPostDto,
      error: PostNotFoundError,
    }).annotate(OpenApi.Summary, "Get a post by id"),
    HttpApiEndpoint.post("create", "/", {
      payload: CreatePostDto,
      success: GetPostDto.pipe(HttpApiSchema.status(201)),
    })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Create a post"),
    HttpApiEndpoint.patch("update", "/:id", {
      params: { id: PostId },
      payload: UpdatePostDto,
      success: GetPostDto,
      error: [PostNotFoundError, ForbiddenError],
    })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Update a post (author or admin)"),
    HttpApiEndpoint.delete("delete", "/:id", {
      params: { id: PostId },
      error: [PostNotFoundError, ForbiddenError],
    })
      .middleware(Auth)
      .annotate(OpenApi.Summary, "Delete a post (author or admin)"),
  )
  .prefix("/posts") {}
