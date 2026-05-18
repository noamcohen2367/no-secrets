// ─── Types barrel ─────────────────────────────────────────────────────────────
// Re-export all domain types + UI-only types.

export type {
  InstructionStatus,
  InstructionPriority,
  EnvironmentMemberRole,
  SourceType,
  ActivityEventType,
  User,
  Tag,
  Source,
  EnvironmentMember,
  Environment,
  Instruction,
  Comment,
  ActivityEvent,
} from './domain';

// ── UI-only types (not part of the domain model) ──────────────────────────────

/** View mode for the Environment screen */
export type ViewMode = 'table' | 'dashboard';

/** A single filter chip definition */
export interface FilterChipDef {
  key: string;
  label: string;
  count?: number;
}
