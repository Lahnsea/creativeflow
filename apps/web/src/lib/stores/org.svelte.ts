import { orgApi } from '../api/v1'

export interface OrgSummary {
  id: string
  name: string
  slug: string
  role: string
}

export interface WorkspaceSummary {
  id: string
  name: string
  slug: string
}

class TenantState {
  user = $state<any>(null)
  organizations = $state<OrgSummary[]>([])
  activeOrg = $state<OrgSummary | null>(null)
  workspaces = $state<WorkspaceSummary[]>([])
  activeWorkspaceId = $state<string | null>(null)
  loading = $state(false)

  async syncForSlug(slug: string) {
    this.loading = true
    try {
      const orgs = await orgApi.list()
      this.organizations = orgs
      const found = orgs.find((o) => o.slug === slug) ?? orgs[0] ?? null
      this.activeOrg = found
      if (found) {
        const ws = await orgApi.listWorkspaces(found.id)
        this.workspaces = ws
        if (!this.activeWorkspaceId || !ws.some((w) => w.id === this.activeWorkspaceId)) {
          this.activeWorkspaceId = ws[0]?.id ?? null
        }
      }
      return found
    } finally {
      this.loading = false
    }
  }
}

export const tenantState = new TenantState()
