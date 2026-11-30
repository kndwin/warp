create table members (
  id text primary key,
  "workspaceId" text not null,
  name text not null,
  email text not null
);

create table projects (
  id text primary key,
  "workspaceId" text not null,
  name text not null
);

create table issues (
  id text primary key,
  "projectId" text not null,
  "assigneeId" text,
  title text not null check (title <> ''),
  closed boolean not null default false
);
