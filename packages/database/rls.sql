-- CreativeFlow PostgreSQL Row-Level Security (RLS) Policies
-- Melindungi seluruh tabel multi-tenant berdasarkan organization_id.
-- Gunakan: SET LOCAL app.current_org_id = '<org_id>'; pada transaksi tenant.

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'workspaces',
    'join_requests',
    'projects',
    'project_members',
    'content_items',
    'content_briefs',
    'tasks',
    'task_assignees',
    'task_dependencies',
    'workflow_stages',
    'status_histories',
    'media_assets',
    'media_versions',
    'reviews',
    'review_comments',
    'notifications',
    'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables
  LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I
       USING (
         current_setting(''app.current_org_id'', true) IS NULL
         OR current_setting(''app.current_org_id'', true) = ''''
         OR organization_id = current_setting(''app.current_org_id'', true)
       )
       WITH CHECK (
         current_setting(''app.current_org_id'', true) IS NULL
         OR current_setting(''app.current_org_id'', true) = ''''
         OR organization_id = current_setting(''app.current_org_id'', true)
       );',
      tbl
    );
  END LOOP;
END $$;
