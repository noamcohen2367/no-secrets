import { z } from 'zod';

// ─── Primitive schemas ────────────────────────────────────────────────────────

export const UserDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().optional(),
});

export const TagDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  color: z.string().optional(),
});

export const SourceDtoSchema = z.object({
  id: z.string(),
  label: z.string(),
  type: z.string(),
});

// ─── Composite schemas ────────────────────────────────────────────────────────

export const EnvironmentMemberDtoSchema = z.object({
  user: UserDtoSchema,
  role: z.string(),
  joined_at: z.string(),
});

export const EnvironmentDtoSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().optional(),
  instruction_count: z.number(),
  members: z.array(EnvironmentMemberDtoSchema),
  created_at: z.string(),
});

export const InstructionDtoSchema = z.object({
  id: z.string(),
  env_id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  status: z.string(),
  priority: z.string(),
  due_date: z.string().optional(),
  created_at: z.string(),
  updated_at: z.string(),
  comment_count: z.number(),
  assignees: z.array(
    z.object({ user: UserDtoSchema, assigned_at: z.string() }),
  ),
  tags: z.array(TagDtoSchema),
  source: SourceDtoSchema.optional(),
});

export const CommentDtoSchema = z.object({
  id: z.string(),
  instruction_id: z.string(),
  content: z.string(),
  created_at: z.string(),
  author: UserDtoSchema,
});

export const ActivityEventDtoSchema = z.object({
  id: z.string(),
  instruction_id: z.string(),
  type: z.string(),
  metadata: z.record(z.string(), z.unknown()).optional(),
  created_at: z.string(),
  actor: UserDtoSchema,
});

// ─── List response schemas ────────────────────────────────────────────────────

export const EnvironmentListSchema = z.array(EnvironmentDtoSchema);
export const InstructionListSchema = z.array(InstructionDtoSchema);
export const CommentListSchema = z.array(CommentDtoSchema);
export const ActivityListSchema = z.array(ActivityEventDtoSchema);
