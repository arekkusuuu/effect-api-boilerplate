import { UserCustomData } from "#src/users/domain/user.entity.ts";
import { Schema } from "effect";

export class UpdateMeDto extends Schema.Class<UpdateMeDto>("UpdateMeDto")({
  bio: UserCustomData.fields.bio.annotate({ examples: ["Hello, I write about Effect."] }),
}) {}
