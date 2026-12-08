import { Api } from "#src/_shared/http/api.ts";
import { CurrentUser } from "#src/auth/infrastructure/http/authentication.middleware.ts";
import type { PostRepository } from "#src/posts/application/ports/post.repository.ts";
import { createPost } from "#src/posts/application/use-cases/create-post.use-case.ts";
import { deletePost } from "#src/posts/application/use-cases/delete-post.use-case.ts";
import { getPost } from "#src/posts/application/use-cases/get-post.use-case.ts";
import { getPosts } from "#src/posts/application/use-cases/get-posts.use-case.ts";
import { updatePost } from "#src/posts/application/use-cases/update-post.use-case.ts";
import type { Post } from "#src/posts/domain/post.entity.ts";
import { GetPostDto } from "#src/posts/infrastructure/http/dtos/responses/get-post.dto.ts";
import { Effect } from "effect";
import { HttpApiBuilder } from "effect/http-api";

const toGetPostDto = (post: Post) => new GetPostDto(post);

export const PostsHandlersLive = HttpApiBuilder.group(Api, "posts", (handlers) =>
  Effect.gen(function* () {
    const ports = yield* Effect.context<PostRepository>();
    const run = Effect.provideContext(ports);

    return handlers.handleAll({
      findAll: Effect.fn("posts.findAll")(function* () {
        const posts = yield* run(getPosts());
        return posts.map(toGetPostDto);
      }),
      findById: Effect.fn("posts.findById")(function* ({ params: { id } }) {
        return toGetPostDto(yield* run(getPost(id)));
      }),
      create: Effect.fn("posts.create")(function* ({ payload }) {
        const actor = yield* CurrentUser;
        return toGetPostDto(yield* run(createPost(actor, payload)));
      }),
      update: Effect.fn("posts.update")(function* ({ params: { id }, payload }) {
        const actor = yield* CurrentUser;
        return toGetPostDto(yield* run(updatePost(actor, id, payload)));
      }),
      delete: Effect.fn("posts.delete")(function* ({ params: { id } }) {
        const actor = yield* CurrentUser;
        yield* run(deletePost(actor, id));
      }),
    });
  }),
);
