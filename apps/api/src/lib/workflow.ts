import type { WorkflowStage } from '@creativeflow/shared'

const ALLOWED_TRANSITIONS: Record<WorkflowStage, readonly WorkflowStage[]> = {
  BRIEF: ['SCRIPTING'],
  SCRIPTING: ['BRIEF', 'PRODUCTION'],
  PRODUCTION: ['SCRIPTING', 'EDITING'],
  EDITING: ['PRODUCTION', 'IN_REVIEW'],
  IN_REVIEW: ['REVISION', 'APPROVED'],
  REVISION: ['EDITING', 'IN_REVIEW'],
  APPROVED: ['SCHEDULED', 'PUBLISHED'],
  SCHEDULED: ['APPROVED', 'PUBLISHED'],
  PUBLISHED: [],
}

export function canTransitionStage(from: WorkflowStage, to: WorkflowStage): boolean {
  if (from === to) return false
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false
}

export function getNextAllowedStages(current: WorkflowStage): readonly WorkflowStage[] {
  return ALLOWED_TRANSITIONS[current] ?? []
}
