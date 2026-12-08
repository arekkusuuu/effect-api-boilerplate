import { UserId } from "#src/users/domain/user.entity.ts";
import { Schema } from "effect";

export const PostId = Schema.String.check(Schema.isUUID()).pipe(Schema.brand("PostId"));
export type PostId = typeof PostId.Type;

export class Post extends Schema.Class<Post>("Post")({
  id: PostId,
  authorId: UserId,
  title: Schema.String.check(Schema.isTrimmed(), Schema.isMinLength(1), Schema.isMaxLength(120)),
  content: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(10_000)),
  createdAt: Schema.DateTimeUtc,
  updatedAt: Schema.DateTimeUtc,
}) {}

export type CreatePost = Pick<Post, "title" | "content">;
export type UpdatePost = Partial<CreatePost>;
