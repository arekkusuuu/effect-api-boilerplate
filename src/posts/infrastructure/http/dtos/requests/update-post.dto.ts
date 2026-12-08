import { CreatePostDto } from "#src/posts/infrastructure/http/dtos/requests/create-post.dto.ts";
import { Schema, Struct } from "effect";

export class UpdatePostDto extends Schema.Class<UpdatePostDto>("UpdatePostDto")(
  CreatePostDto.mapFields(Struct.map(Schema.optionalKey)).fields,
) {}
