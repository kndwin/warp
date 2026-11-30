update members
set name = :name
where id = :id
returning id, "workspaceId", name
