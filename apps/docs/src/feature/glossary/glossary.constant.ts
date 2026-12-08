import type { PageSchema } from "../../platform/content/content.schema.ts"

export const glossaryPage: typeof PageSchema.Type = {
  title: "Glossary",
  summary:
    "Every term the docs use, what it means, and where it lives. Read top to bottom, it follows a row from the contract, through the server, to the screen.",
  sections: [
    {
      heading: "The contract",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "Shape",
              signature: "@warp/schema/shape",
              text: "A named contract for the rows a screen needs: the params a client opens it with, the row Schema, and which field is the key. It names no table and holds no SQL, so the client and server both import it."
            },
            {
              name: "Params",
              text: "The values a client passes to open a shape, such as { projectId }. Each distinct set of params is its own open shape on the server, with its own stream."
            },
            {
              name: "Row",
              text: "One record of a shape. Its fields are JSON primitives (string, number, boolean, null), and its column names match the field names."
            },
            {
              name: "Key",
              text: "The row field that identifies it, usually the primary key. Clients generate keys, so an optimistic insert has its key before the server answers."
            },
            {
              name: "CollectionExpression",
              signature: "@warp/schema/collection-expression",
              text: "A small filter language (eq, isIn, startsWith, and, or…) over a row's columns and a shape's params. It compiles to SQL for SqlShape and to an in-memory predicate for CollectionQuery, and a property test keeps the two in agreement."
            },
            {
              name: "Protocol",
              signature: "@warp/schema/protocol",
              text: "The HTTP API between client and server: resolve a shape to its stream URL, read a shape's rows once, and post mutations."
            }
          ]
        }
      ]
    },
    {
      heading: "The server",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "Shape source",
              signature: "@warp/server/shape-source",
              text: "Serves one shape from one table: a snapshot for given params, matches to test changed rows against params, and optional writes for /mutations. SqlShape, QbShape and ReyloShape each build one."
            },
            {
              name: "SqlShape · QbShape · ReyloShape",
              text: "The three ways to write a shape source: with effect/sql and a CollectionExpression, with an effect-qb table and predicate, or with a reylo .sql query. They can be mixed in one app."
            },
            {
              name: "Snapshot",
              text: "The rows a shape has right now, read inside the change feed so the position it was taken at is known. A new stream starts with it."
            },
            {
              name: "Matches",
              text: "How Warp decides which shapes a change belongs to. It asks the database: the source's own filter runs over the changed rows, so collation and NULL rules are the database's own."
            },
            {
              name: "Change feed",
              signature: "@warp/server/change-feed",
              text: "Records every insert, update and delete on a tracked table, through triggers, whoever makes them: a handler, /mutations, or plain SQL from a migration or psql. One layer, ChangeFeed.layer(), that reads the database from your SqlClient: Postgres, MySQL or SQLite."
            },
            {
              name: "Position",
              text: "Where a change sits in the change feed. Each open shape remembers the last position it has seen, and reads on from there."
            },
            {
              name: "txid",
              text: "The id of the transaction that made a change. A write through Warp returns it, and the change carries it, which is how a client knows its own write has come back."
            },
            {
              name: "Fan-out",
              text: "Reading new changes from the feed, asking each open shape on the changed table whether they match, and appending the matches to their streams."
            },
            {
              name: "Move-in · move-out",
              text: "An update that makes a row start matching a shape arrives there as an insert; one that makes it stop matching arrives as a delete."
            },
            {
              name: "Shape stream",
              text: "An append-only log per open shape, on a durable streams server: the snapshot, then every change. Clients read it from an offset and long-poll for more."
            },
            {
              name: "Must-refetch",
              text: "A control message that retires a stream. The client drops its rows and reads the shape again from the start."
            },
            {
              name: "/mutations",
              text: "The generic write endpoint. It runs a shape source's writes inside the change feed and answers with the txid. Apps can write their own endpoints instead."
            }
          ]
        }
      ]
    },
    {
      heading: "The client",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "Collection",
              signature: "@warp/client/collection",
              text: "Local rows for one shape and one set of params, kept live, with insert, update and delete. Its rows are the synced rows with pending writes laid over them."
            },
            {
              name: "DurableStreamCollection",
              signature: "@warp/client/durable-stream-collection",
              text: "A collection that reads a shape's stream: a snapshot, then live changes, resumed from the last offset it applied."
            },
            {
              name: "QueryCollection",
              signature: "@warp/client/query-collection",
              text: "A collection that fetches rows with a request, and fetches again after writes or on an interval. For data that has no stream, or doesn't need one."
            },
            {
              name: "Synced rows",
              text: "The rows the server has confirmed. Pending writes are laid over them, never mixed in."
            },
            {
              name: "Pending write",
              text: "An optimistic insert, update or delete that is visible at once and waits to settle. If its handler fails, it is dropped, which rolls it back."
            },
            {
              name: "Settle · SettleStrategy",
              signature: "@warp/client/settle-strategy",
              text: "A pending write settles when the synced rows show it, and only then is it removed, so nothing flickers. The handler says how to tell: by txid, by key, by values, by a match function, after a delay, or not at all."
            },
            {
              name: "Status",
              text: "Where a collection is: loading, cached (showing rows saved on the device), ready (caught up with the server) or error."
            },
            {
              name: "CollectionQuery",
              signature: "@warp/client/collection-query",
              text: "A live query over one or more collections, of either kind: from, joins, where, orderBy and select, as a Stream of { status, rows }."
            },
            {
              name: "CollectionStore",
              signature: "@warp/client/collection-store",
              text: "Where a collection saves its synced rows and offset, so the next start shows them at once and resumes the stream. layerOpfs on the web, layerMemory for tests."
            },
            {
              name: "WarpClient",
              signature: "@warp/client/warp-client",
              text: "The protocol client every collection uses, pointed at the server's base URL."
            }
          ]
        }
      ]
    }
  ]
}
