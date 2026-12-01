import type { PageSchema } from "../../platform/content/content.schema.ts"

const example0 = `import * as Shape from "@warp/schema/shape"

export const IssueRowSchema = Schema.Struct({
  id: Schema.String,
  projectId: Schema.String,
  assigneeId: Schema.NullOr(Schema.String),
  title: Schema.String,
  closed: Schema.Boolean
})

export const IssueShape = Shape.make("issues", {
  params: { projectId: Schema.String },
  row: IssueRowSchema,
  key: "id"
})`

const example1 = `// { id: string; projectId: string; ... }
type Issue = Shape.Row<typeof IssueShape>

// { projectId: string }
type IssueParams = Shape.Params<typeof IssueShape>`

const example2 = `const issue = CollectionExpression.columns<Issue>("issues")
const params = CollectionExpression.params<IssueParams>()

CollectionExpression.eq(issue.projectId, params.projectId)`

const example3 = `SqlShape.make(IssueShape, {
  table: "issues",
  where: (row, params) =>
    CollectionExpression.eq(row.projectId, params.projectId)
})`

const example4 = `CollectionExpression.isIn(row.status, ["open", "triage"])`

const example5 = `CollectionExpression.startsWith(row.title, params.prefix)`

const example6 = `CollectionExpression.and(
  CollectionExpression.eq(row.projectId, params.projectId),
  CollectionExpression.not(CollectionExpression.eq(row.closed, true)),
  CollectionExpression.or(
    CollectionExpression.isNull(row.assigneeId),
    CollectionExpression.eq(row.assigneeId, params.memberId)
  )
)`

const example7 = `import { WarpGroup } from "@warp/schema/protocol"

export const AppApi = HttpApi.make("app")
  .add(IssuesGroup)
  .add(MembersGroup)
  .add(WarpGroup)`

const example8 = `curl -X POST localhost:3000/warp/shapes/issues -d '{"projectId":"demo-sync"}'
# {"streamUrl":"http://localhost:4437/shapes/issues/6f1c…","generation":1}`

const example9 = `curl -X POST localhost:3000/warp/mutations -d '{
  "mutations": [{
    "_tag": "update",
    "shape": "issues",
    "key": "demo-1",
    "patch": { "closed": true }
  }]
}'
# {"txid":"7421"}`

export const schemaApiPage: typeof PageSchema.Type = {
  title: "@warp/schema",
  summary: "What the client and the server share: shape contracts, the filter language, and the protocol.",
  sections: [
    {
      heading: "@warp/schema/shape",
      blocks: [
        {
          _tag: "Text",
          text: 'Import it as a namespace: import * as Shape from "@warp/schema/shape".'
        },
        {
          _tag: "Api",
          entries: [
            {
              name: "Shape.make",
              example: example0,
              signature:
                "make(name, { params: Schema.Struct.Fields, row: Schema.Struct<F>, key: keyof Row }): Shape<Name, P, F, K>",
              text: "Defines a shape. Throws InvalidShape when key is not one of the row's fields."
            },
            {
              name: "Shape<Name, P, F, K>",
              signature: "{ name: Name; params: Schema.Struct<P>; row: Schema.Struct<F>; key: K }",
              text: "The contract itself. Nothing in it touches storage."
            },
            { name: "Shape.Row<S>", example: example1, text: "The row type of a shape." },
            { name: "Shape.Params<S>", text: "The params type of a shape." },
            { name: "Shape.Any", text: "Any shape, for generic code." }
          ]
        }
      ]
    },
    {
      heading: "@warp/schema/collection-expression",
      blocks: [
        {
          _tag: "Text",
          text: "Builds an Expression: a plain data AST that SqlShape compiles to SQL and CollectionQuery compiles to a predicate. Operands are columns, params or JSON literals, and both sides of a comparison must have the same type."
        },
        {
          _tag: "Api",
          entries: [
            {
              name: "columns",
              example: example2,
              signature: "columns<Row>(table: string): Columns<Row>",
              text: "Typed references to a table's columns, by field name. SqlShape and CollectionQuery hand you these, so you rarely call it."
            },
            {
              name: "params",
              signature: "params<P>(): Params<P>",
              text: "Typed references to a shape's params, filled in when the shape is opened."
            },
            { name: "col · param · lit", text: "Build one column reference, param reference or literal by hand." },
            {
              name: "eq · neq · lt · lte · gt · gte",
              example: example3,
              signature: "eq<A>(left: Operand<A>, right: Operand<A>): Expression",
              text: 'Comparisons. Text compares by code point, the same as Postgres COLLATE "C" and SQLite BINARY.'
            },
            {
              name: "isIn · isNotIn",
              example: example4,
              signature: "isIn<A>(col: Col<A>, values: ReadonlyArray<Operand<A>>): Expression",
              text: "Membership. NOT IN with a null in the list is never true, as in SQL."
            },
            { name: "isNull · isNotNull", signature: "isNull(col: Col): Expression", text: "Null checks." },
            {
              name: "startsWith",
              example: example5,
              signature: "startsWith(col: Col<string | null>, prefix: Operand<string>): Expression",
              text: "Case-sensitive prefix match, on every database."
            },
            { name: "and · or · not", example: example6, text: "Combine expressions. and() with no arguments is true." }
          ]
        }
      ]
    },
    {
      heading: "@warp/schema/protocol",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "WarpApi · WarpGroup",
              example: example7,
              text: "The protocol as an effect HttpApi, under /warp. Add WarpGroup to your own HttpApi to serve Warp next to your endpoints."
            },
            {
              name: "POST /warp/shapes/:name",
              example: example8,
              language: "shell",
              signature: "params → { streamUrl: string; generation: number }",
              text: "resolveShape. Opens the shape for these params, or finds it open, and returns its stream URL."
            },
            {
              name: "POST /warp/shapes/:name/rows",
              signature: "params → ReadonlyArray<Row>",
              text: "readShape. The shape's rows once, without a stream. QueryCollection uses it by default."
            },
            {
              name: "POST /warp/mutations",
              example: example9,
              language: "shell",
              signature: "{ mutations: ReadonlyArray<Mutation> } → { txid: string }",
              text: "mutate. Runs each mutation through its shape source's writes, in one tracked transaction."
            }
          ]
        }
      ]
    },
    {
      heading: "@warp/schema/protocol-schema",
      blocks: [
        {
          _tag: "Api",
          entries: [
            {
              name: "MutationSchema",
              signature:
                '{ _tag: "insert"; shape; value } | { _tag: "update"; shape; key; patch } | { _tag: "delete"; shape; key }',
              text: "One write on the wire."
            },
            { name: "ResolvedShapeSchema · MutationResultSchema", text: "The two success bodies above." },
            { name: "ShapeNotFound", signature: "{ name: string } · 404", text: "No source serves this shape." },
            {
              name: "MutationRejected",
              signature: "{ reason: string } · 400",
              text: "Params or a write didn't decode, or a source refused it."
            }
          ]
        }
      ]
    }
  ]
}
