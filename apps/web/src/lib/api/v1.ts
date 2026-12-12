import type { ApiResponse, HealthStatus } from '@creativeflow/shared';

const API_BASE = 'http://localhost:3000';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
	const res = await fetch(`${API_BASE}${path}`, {
		...options,
		credentials: 'include',
		headers: {
			'Content-Type': 'application/json',
			...(options.headers as Record<string, string>)
		}
	});

	const json = await res.json().catch(() => null);
	if (!res.ok) {
		const msg = json?.error?.message ?? json?.message ?? 'Terjadi kesalahan pada server';
		throw new Error(msg);
	}
	return json?.data !== undefined ? (json.data as T) : (json as T);
}

export async function fetchHealth(): Promise<ApiResponse<HealthStatus>> {
	const res = await fetch(`${API_BASE}/api/v1/health`, { credentials: 'include' });
	return res.json();
}

export const authApi = {
	getMe: () => request<{ user: any; session: any }>('/api/v1/auth/me'),
	updateProfile: (data: { name: string; image?: string | null }) =>
		request<{ id: string; name: string; email: string; image: string | null }>('/api/v1/auth/me', {
			method: 'PATCH',
			body: JSON.stringify(data)
		}),
	signIn: (email: string, password: string) =>
		request('/api/auth/sign-in/email', {
			method: 'POST',
			body: JSON.stringify({ email, password })
		}),
	signUp: (name: string, email: string, password: string) =>
		request('/api/auth/sign-up/email', {
			method: 'POST',
			body: JSON.stringify({ name, email, password })
		}),
	signOut: () =>
		request('/api/auth/sign-out', {
			method: 'POST',
			body: JSON.stringify({})
		})
};

export const orgApi = {
	list: () => request<any[]>('/api/v1/organizations'),
	create: (name: string, slug: string) =>
		request<any>('/api/v1/organizations', {
			method: 'POST',
			body: JSON.stringify({ name, slug })
		}),
	listWorkspaces: (orgId: string) => request<any[]>(`/api/v1/organizations/${orgId}/workspaces`),
	createWorkspace: (orgId: string, data: { name: string; slug: string; description?: string }) =>
		request<any>(`/api/v1/organizations/${orgId}/workspaces`, {
			method: 'POST',
			body: JSON.stringify(data)
		}),
	listMembers: (orgId: string) => request<any[]>(`/api/v1/organizations/${orgId}/members`),
	inviteMember: (orgId: string, email: string, role: string) =>
		request<any>(`/api/v1/organizations/${orgId}/invitations`, {
			method: 'POST',
			body: JSON.stringify({ email, role })
		}),
	listMyInvitations: () => request<any[]>('/api/v1/organizations/invitations/pending'),
	acceptInvitation: (id: string) =>
		request<{ organizationId: string; role: string }>(
			`/api/v1/organizations/invitations/${id}/accept`,
			{ method: 'POST' }
		),
	directory: (search = '') =>
		request<{ id: string; name: string; slug: string }[]>(
			`/api/v1/organizations/directory?search=${encodeURIComponent(search)}`
		),
	listMyJoinRequests: () => request<any[]>('/api/v1/organizations/join-requests/mine'),
	requestJoin: (orgId: string, requestedRole: string, note?: string) =>
		request<any>(`/api/v1/organizations/${orgId}/join-requests`, {
			method: 'POST',
			body: JSON.stringify({ requestedRole, note })
		}),
	listOrgJoinRequests: (orgId: string) =>
		request<any[]>(`/api/v1/organizations/${orgId}/join-requests`),
	decideJoinRequest: (
		orgId: string,
		requestId: string,
		decision: 'approved' | 'rejected',
		role?: string
	) =>
		request<any>(`/api/v1/organizations/${orgId}/join-requests/${requestId}/decide`, {
			method: 'POST',
			body: JSON.stringify({ decision, role })
		}),
	updateMemberRole: (orgId: string, memberId: string, role: string) =>
		request<any>(`/api/v1/organizations/${orgId}/members/${memberId}`, {
			method: 'PATCH',
			body: JSON.stringify({ role })
		})
};

export const tenantApi = {
	dashboard: (orgId: string) => request<any>(`/api/v1/orgs/${orgId}/dashboard/overview`),
	listProjects: (orgId: string, params = '') =>
		request<{ items: any[]; pagination: any }>(`/api/v1/orgs/${orgId}/projects${params}`),
	createProject: (orgId: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/projects`, { method: 'POST', body: JSON.stringify(data) }),
	updateProject: (orgId: string, id: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/projects/${id}`, {
			method: 'PATCH',
			body: JSON.stringify(data)
		}),

	listContent: (orgId: string) => request<any[]>(`/api/v1/orgs/${orgId}/content`),
	createContent: (orgId: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/content`, { method: 'POST', body: JSON.stringify(data) }),
	bulkCreateContent: (orgId: string, projectId: string, items: any[]) =>
		request<{ importedCount: number; items: any[] }>(`/api/v1/orgs/${orgId}/content/bulk`, {
			method: 'POST',
			body: JSON.stringify({ projectId, items })
		}),
	transitionStage: (orgId: string, id: string, stage: string, note?: string) =>
		request<any>(`/api/v1/orgs/${orgId}/content/${id}/stage`, {
			method: 'PATCH',
			body: JSON.stringify({ stage, note })
		}),
	getContentHistory: (orgId: string, id: string) =>
		request<any[]>(`/api/v1/orgs/${orgId}/content/${id}/history`),

	listTasks: (orgId: string) => request<any[]>(`/api/v1/orgs/${orgId}/tasks`),
	createTask: (orgId: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/tasks`, { method: 'POST', body: JSON.stringify(data) }),
	updateTask: (orgId: string, id: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/tasks/${id}`, {
			method: 'PATCH',
			body: JSON.stringify(data)
		}),

	listMedia: (orgId: string) => request<any[]>(`/api/v1/orgs/${orgId}/media`),
	getUploadUrl: (
		orgId: string,
		data: { contentItemId: string; fileName: string; mimeType: string }
	) =>
		request<{ storageKey: string; uploadUrl: string; expiresInSeconds: number }>(
			`/api/v1/orgs/${orgId}/media/upload-url`,
			{ method: 'POST', body: JSON.stringify(data) }
		),
	createMediaVersion: (orgId: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/media`, { method: 'POST', body: JSON.stringify(data) }),

	listReviews: (orgId: string) => request<any[]>(`/api/v1/orgs/${orgId}/reviews`),
	submitReview: (
		orgId: string,
		data: { contentItemId: string; mediaVersionId: string; summary?: string }
	) =>
		request<any>(`/api/v1/orgs/${orgId}/reviews`, { method: 'POST', body: JSON.stringify(data) }),
	decideReview: (
		orgId: string,
		id: string,
		decision: 'approved' | 'revision_requested',
		summary?: string
	) =>
		request<any>(`/api/v1/orgs/${orgId}/reviews/${id}/decision`, {
			method: 'POST',
			body: JSON.stringify({ decision, summary })
		}),
	addReviewComment: (orgId: string, id: string, comment: string, timestampSec?: number | null) =>
		request<any>(`/api/v1/orgs/${orgId}/reviews/${id}/comments`, {
			method: 'POST',
			body: JSON.stringify({ comment, timestampSec })
		}),

	listCalendar: (orgId: string, platform = 'all') =>
		request<any[]>(`/api/v1/orgs/${orgId}/calendar?platform=${platform}`),
	scheduleContent: (orgId: string, contentId: string, data: any) =>
		request<any>(`/api/v1/orgs/${orgId}/calendar/${contentId}/schedule`, {
			method: 'PATCH',
			body: JSON.stringify(data)
		}),
	exportCalendarUrl: (orgId: string) => `${API_BASE}/api/v1/orgs/${orgId}/calendar/export`,

	listNotifications: (orgId: string) => request<any[]>(`/api/v1/orgs/${orgId}/notifications`),
	markNotificationRead: (orgId: string, id: string) =>
		request<any>(`/api/v1/orgs/${orgId}/notifications/${id}/read`, { method: 'PATCH' })
};
