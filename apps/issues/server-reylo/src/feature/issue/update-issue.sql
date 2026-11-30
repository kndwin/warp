update issues
set title = btrim(coalesce(:title::nullable(text), title)),
  closed = coalesce(:closed::nullable(boolean), closed),
  "projectId" = coalesce(:projectId::nullable(text), "projectId")
where id = :id
returning id
