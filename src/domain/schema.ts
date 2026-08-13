export type PostgresType =
  | "bigint"
  | "boolean"
  | "integer"
  | "jsonb"
  | "text"
  | "timestamp"
  | "timestamptz"
  | "uuid";

export interface SchemaColumn {
  id: string;
  name: string;
  type: PostgresType;
  isArray?: boolean;
  isPrimaryKey?: boolean;
  isNullable?: boolean;
  isUnique?: boolean;
  defaultValue?: string;
}

export interface SchemaTable {
  id: string;
  name: string;
  position: { x: number; y: number };
  columns: SchemaColumn[];
}

export interface SchemaRelation {
  id: string;
  sourceTableId: string;
  sourceColumnId: string;
  targetTableId: string;
  targetColumnId: string;
  onDelete: "cascade" | "restrict" | "set null" | "no action";
  onUpdate: "cascade" | "restrict" | "set null" | "no action";
}

export interface SchemaDocument {
  version: 1;
  name: string;
  tables: SchemaTable[];
  relations: SchemaRelation[];
}

export const exampleSchema: SchemaDocument = {
  version: 1,
  name: "Product workspace",
  tables: [
    {
      id: "table-users",
      name: "users",
      position: { x: 112, y: 126 },
      columns: [
        {
          id: "users-id",
          name: "id",
          type: "uuid",
          isPrimaryKey: true,
          defaultValue: "gen_random_uuid()",
        },
        { id: "users-email", name: "email", type: "text", isUnique: true },
        {
          id: "users-profile",
          name: "profile",
          type: "jsonb",
          isNullable: true,
        },
        {
          id: "users-created-at",
          name: "created_at",
          type: "timestamptz",
          defaultValue: "now()",
        },
      ],
    },
    {
      id: "table-posts",
      name: "posts",
      position: { x: 482, y: 238 },
      columns: [
        { id: "posts-id", name: "id", type: "bigint", isPrimaryKey: true },
        { id: "posts-author-id", name: "author_id", type: "uuid" },
        { id: "posts-title", name: "title", type: "text" },
        { id: "posts-tags", name: "tags", type: "text", isArray: true },
        {
          id: "posts-published-at",
          name: "published_at",
          type: "timestamptz",
          isNullable: true,
        },
      ],
    },
  ],
  relations: [
    {
      id: "posts-author-users-id",
      sourceTableId: "table-posts",
      sourceColumnId: "posts-author-id",
      targetTableId: "table-users",
      targetColumnId: "users-id",
      onDelete: "cascade",
      onUpdate: "cascade",
    },
  ],
};
