import type {
  PostgresType,
  SchemaColumn,
  SchemaDocument,
  SchemaRelation,
  SchemaTable,
} from "../domain/schema";

const prismaTypes: Record<PostgresType, string> = {
  bigint: "BigInt",
  boolean: "Boolean",
  integer: "Int",
  jsonb: "Json",
  text: "String",
  timestamp: "DateTime @db.Timestamp(6)",
  timestamptz: "DateTime @db.Timestamptz(6)",
  uuid: "String @db.Uuid",
};

const actionMap = {
  cascade: "Cascade",
  restrict: "Restrict",
  "set null": "SetNull",
  "no action": "NoAction",
};

function defaultAttribute(column: SchemaColumn) {
  if (!column.defaultValue) return "";
  if (column.defaultValue === "now()") return " @default(now())";
  if (column.defaultValue === "gen_random_uuid()") return " @default(uuid())";
  if (/^-?\d+(\.\d+)?$/.test(column.defaultValue)) {
    return ` @default(${column.defaultValue})`;
  }

  return ` @default(dbgenerated("${column.defaultValue.replaceAll('"', '\\"')}"))`;
}

function scalarField(column: SchemaColumn) {
  const type = `${prismaTypes[column.type]}${column.isArray ? "[]" : ""}`;
  const optional = column.isNullable ? "?" : "";
  const attributes = [
    column.isPrimaryKey ? " @id" : "",
    column.isUnique ? " @unique" : "",
    defaultAttribute(column),
  ].join("");

  return `  ${column.name} ${type}${optional}${attributes}`;
}

function relationName(relation: SchemaRelation) {
  return `${relation.sourceTableId}_${relation.sourceColumnId}_${relation.targetTableId}`.replaceAll(
    "-",
    "_",
  );
}

function sourceRelationField(
  relation: SchemaRelation,
  targetTable: SchemaTable,
  sourceColumn: SchemaColumn,
  targetColumn: SchemaColumn,
) {
  const relationId = relationName(relation);
  const fieldName = targetTable.name;
  return `  ${fieldName} ${targetTable.name} @relation("${relationId}", fields: [${sourceColumn.name}], references: [${targetColumn.name}], onDelete: ${actionMap[relation.onDelete]}, onUpdate: ${actionMap[relation.onUpdate]})`;
}

function targetRelationField(
  relation: SchemaRelation,
  sourceTable: SchemaTable,
) {
  const relationId = relationName(relation);
  return `  ${sourceTable.name} ${sourceTable.name}[] @relation("${relationId}")`;
}

function modelSql(table: SchemaTable, document: SchemaDocument) {
  const tableById = new Map(document.tables.map((item) => [item.id, item]));
  const relationFields: string[] = [];

  for (const relation of document.relations) {
    if (relation.sourceTableId === table.id) {
      const targetTable = tableById.get(relation.targetTableId);
      const sourceColumn = table.columns.find(
        (column) => column.id === relation.sourceColumnId,
      );
      const targetColumn = targetTable?.columns.find(
        (column) => column.id === relation.targetColumnId,
      );
      if (targetTable && sourceColumn && targetColumn)
        relationFields.push(
          sourceRelationField(
            relation,
            targetTable,
            sourceColumn,
            targetColumn,
          ),
        );
    }

    if (relation.targetTableId === table.id) {
      const sourceTable = tableById.get(relation.sourceTableId);
      if (sourceTable)
        relationFields.push(targetRelationField(relation, sourceTable));
    }
  }

  return [
    `model ${table.name} {`,
    ...table.columns.map(scalarField),
    ...(relationFields.length ? ["", ...relationFields] : []),
    "}",
  ].join("\n");
}

export function generatePrismaSchema(document: SchemaDocument) {
  return [
    'generator client {\n  provider = "prisma-client-js"\n}',
    'datasource db {\n  provider = "postgresql"\n  url      = env("DATABASE_URL")\n}',
    ...document.tables.map((table) => modelSql(table, document)),
  ].join("\n\n");
}
