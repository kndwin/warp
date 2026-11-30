-- effect-db:up
create schema if not exists "public";
create table "public"."issues" ("id" text not null, "projectId" text not null, "assigneeId" text, "title" text not null, "closed" boolean default false not null, primary key ("id"), constraint "issues_title_check" check (title != ('')));
create table "public"."members" ("id" text not null, "workspaceId" text not null, "name" text not null, "email" text not null, primary key ("id"));
create table "public"."projects" ("id" text not null, "workspaceId" text not null, "name" text not null, primary key ("id"));
-- effect-db:down
drop table "public"."projects";
drop table "public"."members";
drop table "public"."issues";
drop schema if exists "public" cascade;
