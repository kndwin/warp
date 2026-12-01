update issues
set title = trim(coalesce(:title::nullable(text), title)),
  closed = coalesce(:closed::nullable(int), closed),
  projectId = coalesce(:projectId::nullable(text), projectId)
where id = :id
