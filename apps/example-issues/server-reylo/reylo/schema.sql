create table members (
  id varchar(64) primary key,
  workspaceId varchar(64) not null,
  name varchar(255) not null,
  email varchar(255) not null
);

create table projects (
  id varchar(64) primary key,
  workspaceId varchar(64) not null,
  name varchar(255) not null
);

create table issues (
  id varchar(64) primary key,
  projectId varchar(64) not null,
  assigneeId varchar(64),
  title varchar(255) not null check (title <> ''),
  closed boolean not null default false
);
