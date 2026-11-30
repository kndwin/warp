create table members (
  id varchar(64) not null,
  workspaceId varchar(64) not null,
  name varchar(255) not null,
  email varchar(255) not null,
  primary key (id)
);
