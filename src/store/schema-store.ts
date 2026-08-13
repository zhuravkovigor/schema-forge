import { create } from "zustand";

import {
  exampleSchema,
  type PostgresType,
  type SchemaDocument,
  type SchemaTable,
} from "../domain/schema";

interface SchemaStore {
  document: SchemaDocument;
  selectedTableId: string | null;
  addTable: () => void;
  addColumn: (tableId: string) => void;
  addRelation: (
    sourceTableId: string,
    sourceColumnId: string,
    targetTableId: string,
    targetColumnId: string,
  ) => void;
  selectTable: (tableId: string | null) => void;
  setTablePosition: (
    tableId: string,
    position: SchemaTable["position"],
  ) => void;
  updateTableName: (tableId: string, name: string) => void;
}

const createTableId = () => `table-${crypto.randomUUID()}`;

export const useSchemaStore = create<SchemaStore>((set) => ({
  document: exampleSchema,
  selectedTableId: null,
  addTable: () =>
    set((state) => {
      const id = createTableId();
      const table: SchemaTable = {
        id,
        name: `new_table_${state.document.tables.length + 1}`,
        position: { x: 260, y: 160 },
        columns: [
          { id: `${id}-id`, name: "id", type: "uuid", isPrimaryKey: true },
        ],
      };

      return {
        document: {
          ...state.document,
          tables: [...state.document.tables, table],
        },
        selectedTableId: id,
      };
    }),
  addColumn: (tableId) =>
    set((state) => ({
      document: {
        ...state.document,
        tables: state.document.tables.map((table) => {
          if (table.id !== tableId) return table;

          const id = `${tableId}-column-${crypto.randomUUID()}`;
          return {
            ...table,
            columns: [
              ...table.columns,
              {
                id,
                name: `column_${table.columns.length + 1}`,
                type: "text" as PostgresType,
                isNullable: true,
              },
            ],
          };
        }),
      },
    })),
  addRelation: (sourceTableId, sourceColumnId, targetTableId, targetColumnId) =>
    set((state) => {
      const isDuplicate = state.document.relations.some(
        (relation) =>
          relation.sourceTableId === sourceTableId &&
          relation.sourceColumnId === sourceColumnId &&
          relation.targetTableId === targetTableId &&
          relation.targetColumnId === targetColumnId,
      );

      if (sourceTableId === targetTableId || isDuplicate) return state;

      return {
        document: {
          ...state.document,
          relations: [
            ...state.document.relations,
            {
              id: `relation-${sourceColumnId}-${targetColumnId}`,
              sourceTableId,
              sourceColumnId,
              targetTableId,
              targetColumnId,
              onDelete: "no action",
              onUpdate: "no action",
            },
          ],
        },
      };
    }),
  selectTable: (tableId) => set({ selectedTableId: tableId }),
  setTablePosition: (tableId, position) =>
    set((state) => ({
      document: {
        ...state.document,
        tables: state.document.tables.map((table) =>
          table.id === tableId ? { ...table, position } : table,
        ),
      },
    })),
  updateTableName: (tableId, name) =>
    set((state) => ({
      document: {
        ...state.document,
        tables: state.document.tables.map((table) =>
          table.id === tableId ? { ...table, name } : table,
        ),
      },
    })),
}));
