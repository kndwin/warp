import type { MysqlClient } from "@effect/sql-mysql2"
import { Option } from "effect"
import type { CaptureStrategy } from "../capture-strategy/capture-strategy.dsl.ts"
import type { ChangeLog } from "../change-log/change-log.service.ts"
import * as MysqlBinlogFeed from "../mysql-binlog-feed/mysql-binlog-feed.make.ts"
import type { BinlogConnectionSchema } from "../mysql-binlog-feed/mysql-binlog-feed.schema.ts"

export const Binlog = (options: {
  readonly serverId: number
  readonly connection?: typeof BinlogConnectionSchema.Type
}): CaptureStrategy<MysqlClient.MysqlClient | ChangeLog> => ({
  _tag: "MysqlBinlog",
  feed: MysqlBinlogFeed.make({ serverId: options.serverId, connection: Option.fromNullishOr(options.connection) })
})
