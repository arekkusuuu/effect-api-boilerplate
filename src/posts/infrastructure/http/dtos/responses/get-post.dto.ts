import { Post } from "#src/posts/domain/post.entity.ts";
import { Schema } from "effect";

export class GetPostDto extends Schema.Class<GetPostDto>("GetPostDto")({
  id: Post.fields.id,
  authorId: Post.fields.authorId,
  title: Post.fields.title,
  content: Post.fields.content,
  createdAt: Post.fields.createdAt,
  updatedAt: Post.fields.updatedAt,
}) {}
