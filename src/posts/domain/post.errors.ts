import { Schema } from "effect";

export class PostNotFoundError extends Schema.TaggedError<PostNotFoundError>()(
  "PostNotFoundError",
  { message: Schema.String },
  { httpApiStatus: 404 },
) {}
