import { Post } from "#src/posts/domain/post.entity.ts";
import { Schema } from "effect";

export class CreatePostDto extends Schema.Class<CreatePostDto>("CreatePostDto")({
  title: Post.fields.title.annotate({ examples: ["Hello world"] }),
  content: Post.fields.content.annotate({ examples: ["My first post."] }),
}) {}
