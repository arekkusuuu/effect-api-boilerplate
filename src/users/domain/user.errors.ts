import { Schema } from "effect";

export class UserNotFoundError extends Schema.TaggedError<UserNotFoundError>()(
  "UserNotFoundError",
  { message: Schema.String },
  { httpApiStatus: 404 },
) {}
