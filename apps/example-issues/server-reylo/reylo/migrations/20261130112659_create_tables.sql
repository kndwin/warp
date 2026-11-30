create table issues (
  id text not null,
  "projectId" text not null,
  "assigneeId" text,
  title text not null,
  closed boolean default false not null,
  constraint issues_title_check check (title <> ''),
  constraint issues_pkey primary key (id)
);
create table members (
  id text not null,
  "workspaceId" text not null,
  name text not null,
  email text not null,
  constraint members_pkey primary key (id)
);
create table projects (
  id text not null,
  "workspaceId" text not null,
  name text not null,
  constraint projects_pkey primary key (id)
);
