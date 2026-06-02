import {
  IsString,
  IsOptional,
  IsEnum,
  IsArray,
  IsBoolean,
  IsDateString,
  IsNotEmpty,
  MaxLength,
  MinLength,
  ArrayMaxSize,
} from 'class-validator';
import { CommunityPostType, CommunityAudience } from '@prisma/client';

export class CreatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsNotEmpty()
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content: string;

  @IsOptional()
  @IsEnum(CommunityPostType)
  postType?: CommunityPostType;

  @IsOptional()
  @IsEnum(CommunityAudience)
  audience?: CommunityAudience;

  @IsOptional()
  @IsString()
  classId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(5)
  mediaUrls?: string[];

  // Poll fields (only when postType === POLL)
  @IsOptional()
  @IsString()
  pollQuestion?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ArrayMaxSize(6)
  pollOptions?: string[];

  @IsOptional()
  @IsDateString()
  pollExpiresAt?: string;
}

export class UpdatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  content?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  mediaUrls?: string[];
}

export class CreateCommentDto {
  @IsNotEmpty()
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  content: string;

  @IsOptional()
  @IsString()
  parentId?: string;
}

export class ReactToPostDto {
  @IsEnum(['LIKE', 'LOVE', 'INSIGHTFUL', 'CELEBRATE'])
  type: string;
}

export class VotePollDto {
  @IsNotEmpty()
  @IsString()
  option: string;
}

export class GetPostsQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsEnum(CommunityPostType)
  postType?: CommunityPostType;

  @IsOptional()
  @IsEnum(CommunityAudience)
  audience?: CommunityAudience;

  @IsOptional()
  @IsString()
  classId?: string;
}
