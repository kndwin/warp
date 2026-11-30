select id, "projectId", "assigneeId", title, closed
from issues
where "projectId" = :projectId
