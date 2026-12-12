import { describe, expect, it } from 'vitest'
import { canTransitionStage, getNextAllowedStages } from '../apps/api/src/lib/workflow'

describe('Production Workflow Transitions', () => {
  it('allows valid sequential progression from BRIEF to PUBLISHED', () => {
    expect(canTransitionStage('BRIEF', 'SCRIPTING')).toBe(true)
    expect(canTransitionStage('SCRIPTING', 'PRODUCTION')).toBe(true)
    expect(canTransitionStage('PRODUCTION', 'EDITING')).toBe(true)
    expect(canTransitionStage('EDITING', 'IN_REVIEW')).toBe(true)
    expect(canTransitionStage('IN_REVIEW', 'APPROVED')).toBe(true)
    expect(canTransitionStage('APPROVED', 'SCHEDULED')).toBe(true)
    expect(canTransitionStage('SCHEDULED', 'PUBLISHED')).toBe(true)
  })

  it('allows revision loop between IN_REVIEW, REVISION, and EDITING', () => {
    expect(canTransitionStage('IN_REVIEW', 'REVISION')).toBe(true)
    expect(canTransitionStage('REVISION', 'EDITING')).toBe(true)
    expect(canTransitionStage('REVISION', 'IN_REVIEW')).toBe(true)
  })

  it('rejects skipping stages or transitioning to same stage', () => {
    expect(canTransitionStage('BRIEF', 'PUBLISHED')).toBe(false)
    expect(canTransitionStage('BRIEF', 'EDITING')).toBe(false)
    expect(canTransitionStage('BRIEF', 'BRIEF')).toBe(false)
    expect(getNextAllowedStages('PUBLISHED')).toEqual([])
  })
})
