// ─── Domain Types ─────────────────────────────────────────────────────────────

export type InstructionStatus =
  | 'open'
  | 'inProgress'
  | 'done'
  | 'todo'
  | 'urgent'
  | 'overdue';

export type InstructionPriority = 'low' | 'medium' | 'high' | 'critical';

export type EnvironmentMemberRole = 'owner' | 'admin' | 'member' | 'viewer';

export type SourceType = 'manual' | 'automated' | 'integration';

export type ActivityEventType =
  | 'created'
  | 'updated'
  | 'statusChanged'
  | 'commented'
  | 'assigned';

export interface User {
  id: string;
  displayName: string;
  email?: string;
  avatarUrl?: string;
}

export interface Tag {
  id: string;
  label: string;
  color?: string;
}

export interface Source {
  id: string;
  name: string;
  type: SourceType;
}

export interface EnvironmentMember {
  user: User;
  role: EnvironmentMemberRole;
}

export interface Environment {
  id: string;
  name: string;
  members: EnvironmentMember[];
}

export interface Instruction {
  id: string;
  title: string;
  description?: string;
  status: InstructionStatus;
  priority: InstructionPriority;
  assignee?: User;
  tags?: Tag[];
  createdAt: Date;
  updatedAt: Date;
}

export interface Comment {
  id: string;
  text: string;
  author: User;
  createdAt: Date;
}

export interface ActivityEvent {
  id: string;
  type: ActivityEventType;
  actor: User;
  timestamp: Date;
  description?: string;
}
