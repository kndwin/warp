create table issues (
  id varchar(64) not null,
  projectId varchar(64) not null,
  assigneeId varchar(64),
  title varchar(255) not null,
  closed tinyint(1) not null default '0',
  primary key (id),
  constraint issues_chk_1 check ((title <> _utf8mb4''))
);
