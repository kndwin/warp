select id, "workspaceId", name
from members
where "workspaceId" = :workspaceId
order by name
