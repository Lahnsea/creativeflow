# CreativeFlow — Entity Relationship Diagram (ERD)

```mermaid
erDiagram
  user ||--o{ session : has
  user ||--o{ account : has
  user ||--o{ member : belongs_to
  organization ||--o{ member : has
  organization ||--o{ invitation : sends
  organization ||--o{ workspaces : owns
  organization ||--o{ projects : owns
  workspaces ||--o{ projects : contains
  projects ||--o{ project_members : has
  user ||--o{ project_members : joins
  projects ||--o{ content_items : contains
  content_items ||--|| content_briefs : has
  content_items ||--o{ tasks : has
  tasks ||--o{ task_assignees : assigned_to
  user ||--o{ task_assignees : works_on
  content_items ||--o{ status_histories : tracks
  content_items ||--o{ media_assets : has
  media_assets ||--o{ media_versions : versions
  media_versions ||--o{ reviews : reviewed_in
  reviews ||--o{ review_comments : has
  organization ||--o{ notifications : scopes
  organization ||--o{ audit_logs : logs
```
