import type {
  PostgresType,
  SchemaColumn,
  SchemaDocument,
  SchemaTable,
} from "../domain/schema";

const sqlTypes: Record<PostgresType, string> = {
  bigint: "bigint",
  boolean: "boolean",
  integer: "integer",
  jsonb: "jsonb",
  text: "text",
  timestamp: "timestamp",
  timestamptz: "timestamptz",
  uuid: "uuid",
};

const quote = (identifier: string) => `"${identifier.replaceAll('"', '""')}"`;

function columnSql(column: SchemaColumn) {
  const parts = [
    quote(column.name),
    `${sqlTypes[column.type]}${column.isArray ? "[]" : ""}`,
  ];

  if (!column.isNullable) parts.push("NOT NULL");
  if (column.defaultValue) parts.push(`DEFAULT ${column.defaultValue}`);

  return parts.join(" ");
}

function tableSql(table: SchemaTable) {
  const columns = table.columns.map(columnSql);
  const primaryKeyColumns = table.columns.filter(
    (column) => column.isPrimaryKey,
  );
  const uniqueColumns = table.columns.filter((column) => column.isUnique);

  if (primaryKeyColumns.length) {
    columns.push(
      `PRIMARY KEY (${primaryKeyColumns.map((column) => quote(column.name)).join(", ")})`,
    );
  }

  for (const column of uniqueColumns) {
    columns.push(`UNIQUE (${quote(column.name)})`);
  }

  return `CREATE TABLE ${quote(table.name)} (\n  ${columns.join(",\n  ")}\n);`;
}

export function generatePostgresSql(document: SchemaDocument) {
  const tableById = new Map(document.tables.map((table) => [table.id, table]));
  const usesRandomUuid = document.tables.some((table) =>
    table.columns.some((column) =>
      column.defaultValue?.includes("gen_random_uuid"),
    ),
  );
  const statements = document.tables.map(tableSql);

  for (const relation of document.relations) {
    const sourceTable = tableById.get(relation.sourceTableId);
    const targetTable = tableById.get(relation.targetTableId);
    const sourceColumn = sourceTable?.columns.find(
      (column) => column.id === relation.sourceColumnId,
    );
    const targetColumn = targetTable?.columns.find(
      (column) => column.id === relation.targetColumnId,
    );

    if (!sourceTable || !targetTable || !sourceColumn || !targetColumn)
      continue;

    statements.push(
      `ALTER TABLE ${quote(sourceTable.name)}\n  ADD CONSTRAINT ${quote(relation.id)} FOREIGN KEY (${quote(sourceColumn.name)})\n  REFERENCES ${quote(targetTable.name)} (${quote(targetColumn.name)}) ON DELETE ${relation.onDelete.toUpperCase()} ON UPDATE ${relation.onUpdate.toUpperCase()};`,
    );
  }

  return [
    usesRandomUuid ? 'CREATE EXTENSION IF NOT EXISTS "pgcrypto";' : "",
    ...statements,
  ]
    .filter(Boolean)
    .join("\n\n");
}
