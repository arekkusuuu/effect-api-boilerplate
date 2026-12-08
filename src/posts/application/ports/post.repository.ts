import type { CreatePost, Post, PostId, UpdatePost } from "#src/posts/domain/post.entity.ts";
import type { PostNotFoundError } from "#src/posts/domain/post.errors.ts";
import type { UserId } from "#src/users/domain/user.entity.ts";
import { Context, type Effect, type Option } from "effect";

export class PostRepository extends Context.Service<
  PostRepository,
  {
    readonly findAll: () => Effect.Effect<Post[]>;
    readonly findById: (id: PostId) => Effect.Effect<Option.Option<Post>>;
    readonly create: (authorId: UserId, data: CreatePost) => Effect.Effect<Post>;
    readonly update: (id: PostId, data: UpdatePost) => Effect.Effect<Post, PostNotFoundError>;
    readonly delete: (id: PostId) => Effect.Effect<void, PostNotFoundError>;
  }
>()("posts/PostRepository") {}
