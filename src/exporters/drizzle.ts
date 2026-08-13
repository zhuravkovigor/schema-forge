import type {
  PostgresType,
  SchemaColumn,
  SchemaDocument,
  SchemaTable,
} from "../domain/schema";

const builders: Record<PostgresType, (column: SchemaColumn) => string> = {
  bigint: (column) => `bigint("${column.name}", { mode: "bigint" })`,
  boolean: (column) => `boolean("${column.name}")`,
  integer: (column) => `integer("${column.name}")`,
  jsonb: (column) => `jsonb("${column.name}")`,
  text: (column) => `text("${column.name}")`,
  timestamp: (column) => `timestamp("${column.name}")`,
  timestamptz: (column) =>
    `timestamp("${column.name}", { withTimezone: true })`,
  uuid: (column) => `uuid("${column.name}")`,
};

function propertyName(name: string) {
  return name.replaceAll(/[^a-zA-Z0-9]+(.)/g, (_, letter: string) =>
    letter.toUpperCase(),
  );
}

function columnSql(column: SchemaColumn) {
  let builder = builders[column.type](column);
  if (column.isArray) builder += ".array()";
  if (column.defaultValue === "now()") builder += ".defaultNow()";
  if (column.defaultValue === "gen_random_uuid()" && column.type === "uuid")
    builder += ".defaultRandom()";
  if (!column.isNullable) builder += ".notNull()";
  if (column.isPrimaryKey) builder += ".primaryKey()";
  if (column.isUnique) builder += ".unique()";

  return `  ${propertyName(column.name)}: ${builder}`;
}

function tableSql(table: SchemaTable, document: SchemaDocument) {
  const references = document.relations.filter(
    (relation) => relation.sourceTableId === table.id,
  );
  const relationLines = references
    .map((relation) => {
      const target = document.tables.find(
        (candidate) => candidate.id === relation.targetTableId,
      );
      const sourceColumn = table.columns.find(
        (column) => column.id === relation.sourceColumnId,
      );
      const targetColumn = target?.columns.find(
        (column) => column.id === relation.targetColumnId,
      );
      if (!target || !sourceColumn || !targetColumn) return "";

      return `foreignKey({ columns: [table.${propertyName(sourceColumn.name)}], foreignColumns: [${propertyName(target.name)}.${propertyName(targetColumn.name)}], name: "${relation.id}" }).onDelete("${relation.onDelete}").onUpdate("${relation.onUpdate}")`;
    })
    .filter(Boolean);

  const definition = ["{", table.columns.map(columnSql).join(",\n"), "}"].join(
    "\n",
  );
  if (!relationLines.length)
    return `export const ${propertyName(table.name)} = pgTable("${table.name}", ${definition});`;

  return `export const ${propertyName(table.name)} = pgTable("${table.name}", ${definition}, (table) => [\n  ${relationLines.join(",\n  ")}\n]);`;
}

export function generateDrizzleSchema(document: SchemaDocument) {
  const types = new Set(
    document.tables.flatMap((table) =>
      table.columns.map((column) => column.type),
    ),
  );
  const imports = [...types].sort().join(", ");
  const needsForeignKey = document.relations.length > 0;
  const importList = [imports, needsForeignKey ? "foreignKey" : ""]
    .filter(Boolean)
    .join(", ");

  return [
    `import { ${importList}, pgTable } from "drizzle-orm/pg-core";`,
    ...document.tables.map((table) => tableSql(table, document)),
  ].join("\n\n");
}
