select id, "workspaceId", name
from projects
where "workspaceId" = :workspaceId
