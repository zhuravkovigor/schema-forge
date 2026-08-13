import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type IsValidConnection,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import {
  Braces,
  Check,
  ChevronDown,
  Code2,
  Database,
  Download,
  GripVertical,
  KeyRound,
  ListPlus,
  Plus,
  Redo2,
  Save,
  Undo2,
  X,
} from "lucide-react";

import "./App.css";
import type { SchemaTable } from "./domain/schema";
import { generateDrizzleSchema } from "./exporters/drizzle";
import { generatePostgresSql } from "./exporters/postgres";
import { generatePrismaSchema } from "./exporters/prisma";
import { useSchemaStore } from "./store/schema-store";

type ExportTarget = "postgres" | "prisma" | "drizzle";
type TableNodeData = {
  table: SchemaTable;
  selected: boolean;
  isConnecting: boolean;
};

function TableNode({ data }: NodeProps<Node<TableNodeData>>) {
  const { table, selected, isConnecting } = data;

  return (
    <article
      className={`table-node${selected ? " table-node--selected" : ""}${isConnecting ? " table-node--connecting" : ""}`}
    >
      <header className="table-node__header">
        <span className="table-node__mark" aria-hidden="true">
          <Database size={13} />
        </span>
        <strong>{table.name}</strong>
        <span className="table-node__count">{table.columns.length}</span>
        <GripVertical
          className="table-node__drag"
          size={15}
          aria-hidden="true"
        />
      </header>
      <div className="table-node__columns">
        {table.columns.map((column) => (
          <div className="column-row" key={column.id}>
            <Handle
              className="column-handle column-handle--target"
              id={column.id}
              position={Position.Left}
              title={`Connect to ${table.name}.${column.name}`}
              type="target"
            />
            <span className="column-row__key" aria-hidden="true">
              {column.isPrimaryKey ? "PK" : column.isUnique ? "UQ" : ""}
            </span>
            <span className="column-row__name">{column.name}</span>
            <span className="column-row__type">
              {column.type}
              {column.isArray ? "[]" : ""}
            </span>
            <Handle
              className="column-handle column-handle--source"
              id={column.id}
              position={Position.Right}
              title={`Create relation from ${table.name}.${column.name}`}
              type="source"
            />
          </div>
        ))}
      </div>
    </article>
  );
}

const nodeTypes = { table: TableNode };

function TableInspector({ table }: { table: SchemaTable }) {
  const addColumn = useSchemaStore((state) => state.addColumn);
  const updateTableName = useSchemaStore((state) => state.updateTableName);
  const form = useForm({
    defaultValues: { name: table.name },
    onSubmit: ({ value }) =>
      updateTableName(table.id, value.name.trim() || table.name),
  });

  return (
    <div className="table-inspector" key={table.id}>
      <div className="inspector-table-title">
        <Database size={17} />
        <span>{table.name}</span>
      </div>
      <form
        className="inspector-form"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          form.handleSubmit();
        }}
      >
        <form.Field name="name">
          {(field) => (
            <label className="field-label">
              Table name
              <input
                aria-label="Table name"
                className="text-input"
                value={field.state.value}
                onBlur={field.handleBlur}
                onChange={(event) => field.handleChange(event.target.value)}
              />
            </label>
          )}
        </form.Field>
        <button className="save-button" type="submit">
          <Save size={15} /> Save changes
        </button>
      </form>

      <div className="inspector-section-heading">
        <span>Columns</span>
        <span>{table.columns.length}</span>
      </div>
      <div className="inspector-columns">
        {table.columns.map((column) => (
          <div className="inspector-column" key={column.id}>
            <span className="inspector-column__name">
              {column.isPrimaryKey ? (
                <KeyRound size={13} />
              ) : (
                <span className="column-placeholder" />
              )}
              {column.name}
            </span>
            <span>
              {column.type}
              {column.isArray ? "[]" : ""}
            </span>
          </div>
        ))}
      </div>
      <button
        className="add-column"
        type="button"
        onClick={() => addColumn(table.id)}
      >
        <ListPlus size={16} /> Add column
      </button>
    </div>
  );
}

function App() {
  const document = useSchemaStore((state) => state.document);
  const selectedTableId = useSchemaStore((state) => state.selectedTableId);
  const addTable = useSchemaStore((state) => state.addTable);
  const addRelation = useSchemaStore((state) => state.addRelation);
  const selectTable = useSchemaStore((state) => state.selectTable);
  const setTablePosition = useSchemaStore((state) => state.setTablePosition);
  const selectedTable = document.tables.find(
    (table) => table.id === selectedTableId,
  );
  const [isCodeOpen, setIsCodeOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exportTarget, setExportTarget] = useState<ExportTarget>("postgres");
  const [isConnecting, setIsConnecting] = useState(false);
  const postgresSql = generatePostgresSql(document);
  const generatedCode: Record<ExportTarget, string> = {
    postgres: postgresSql,
    prisma: generatePrismaSchema(document),
    drizzle: generateDrizzleSchema(document),
  };
  const exportMetadata: Record<
    ExportTarget,
    { label: string; extension: string }
  > = {
    postgres: { label: "PostgreSQL", extension: "sql" },
    prisma: { label: "Prisma", extension: "prisma" },
    drizzle: { label: "Drizzle", extension: "ts" },
  };
  const currentCode = generatedCode[exportTarget];
  const currentExport = exportMetadata[exportTarget];

  const copyCode = async () => {
    await navigator.clipboard.writeText(currentCode);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const downloadCode = () => {
    const url = URL.createObjectURL(
      new Blob([currentCode], { type: "text/plain" }),
    );
    const anchor = window.document.createElement("a");
    anchor.href = url;
    anchor.download = `${document.name.toLowerCase().replaceAll(/[^a-z0-9]+/g, "-") || "schema"}.${currentExport.extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const nodes: Array<Node<TableNodeData>> = document.tables.map((table) => ({
    id: table.id,
    type: "table",
    position: table.position,
    data: { table, selected: table.id === selectedTableId, isConnecting },
  }));

  const edges: Edge[] = document.relations.map((relation) => ({
    id: relation.id,
    source: relation.sourceTableId,
    sourceHandle: relation.sourceColumnId,
    target: relation.targetTableId,
    targetHandle: relation.targetColumnId,
    type: "smoothstep",
    animated: false,
    markerEnd: { type: MarkerType.ArrowClosed, color: "#4b5563" },
    style: { stroke: "#4b5563", strokeWidth: 1.5 },
  }));

  const isValidConnection: IsValidConnection = (connection) => {
    if (
      !connection.source ||
      !connection.target ||
      !connection.sourceHandle ||
      !connection.targetHandle
    )
      return false;
    if (connection.source === connection.target) return false;

    const sourceTable = document.tables.find(
      (table) => table.id === connection.source,
    );
    const targetTable = document.tables.find(
      (table) => table.id === connection.target,
    );
    const sourceColumn = sourceTable?.columns.find(
      (column) => column.id === connection.sourceHandle,
    );
    const targetColumn = targetTable?.columns.find(
      (column) => column.id === connection.targetHandle,
    );

    if (!sourceColumn || !targetColumn) return false;

    return (
      sourceColumn.type === targetColumn.type &&
      sourceColumn.isArray === targetColumn.isArray
    );
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand__icon">
            <Braces size={18} strokeWidth={2.4} />
          </span>
          <span>SchemaForge</span>
        </div>
        <button className="project-switcher" type="button">
          {document.name} <ChevronDown size={15} />
        </button>
        <div className="topbar__actions">
          <button
            className="icon-button"
            type="button"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 size={17} />
          </button>
          <button
            className="icon-button"
            type="button"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 size={17} />
          </button>
          <span className="toolbar-divider" />
          <button
            className="button button--quiet"
            type="button"
            onClick={() => setIsCodeOpen(true)}
          >
            <Download size={16} /> Export
          </button>
          <button
            className="button button--primary"
            type="button"
            onClick={() => setIsCodeOpen(true)}
          >
            <Code2 size={16} /> Code
          </button>
        </div>
      </header>

      <section className="workbench">
        <aside className="sidebar">
          <div className="workspace-label">Workspace</div>
          <div className="schema-title">
            <Database size={17} />
            <span>Schema</span>
            <span className="count">{document.tables.length}</span>
          </div>
          <button className="add-table" type="button" onClick={addTable}>
            <Plus size={17} /> Add table
          </button>
          <nav className="table-list" aria-label="Tables">
            {document.tables.map((table) => (
              <button
                className={`table-list__item${selectedTableId === table.id ? " is-active" : ""}`}
                key={table.id}
                type="button"
                onClick={() => selectTable(table.id)}
              >
                <span>{table.name}</span>
                <span>{table.columns.length}</span>
              </button>
            ))}
          </nav>
          <div className="sidebar__footer">PostgreSQL 16</div>
        </aside>

        <section className="canvas" aria-label="Schema diagram">
          <div
            className={`canvas-title${isConnecting ? " canvas-title--connecting" : ""}`}
          >
            <span>{isConnecting ? "Choose target field" : "Diagram"}</span>
            <span>
              {isConnecting
                ? "Only compatible fields are accepted"
                : "Drag from the right dot to connect"}
            </span>
          </div>
          <ReactFlow
            nodes={nodes}
            edges={edges}
            nodeTypes={nodeTypes}
            onNodeClick={(_, node) => selectTable(node.id)}
            onPaneClick={() => selectTable(null)}
            onNodeDrag={(_, node) => setTablePosition(node.id, node.position)}
            onNodeDragStop={(_, node) =>
              setTablePosition(node.id, node.position)
            }
            onConnectStart={() => setIsConnecting(true)}
            onConnectEnd={() => setIsConnecting(false)}
            onConnect={(connection) => {
              if (
                !connection.source ||
                !connection.sourceHandle ||
                !connection.target ||
                !connection.targetHandle
              )
                return;
              addRelation(
                connection.source,
                connection.sourceHandle,
                connection.target,
                connection.targetHandle,
              );
              setIsConnecting(false);
            }}
            isValidConnection={isValidConnection}
            connectionLineStyle={{ stroke: "#4b5563", strokeWidth: 1.5 }}
            nodesDraggable
            fitView
            fitViewOptions={{ padding: 0.35 }}
            minZoom={0.3}
            maxZoom={1.6}
          >
            <Background color="#d7dde0" gap={18} size={1} />
            <Controls showInteractive={false} />
          </ReactFlow>
          <div className="canvas-label">
            <span className="status-dot" />
            {document.tables.length} tables · {document.relations.length}{" "}
            relation
          </div>
        </section>

        <aside className="inspector">
          <div className="panel-heading">Inspector</div>
          {selectedTable ? (
            <TableInspector table={selectedTable} />
          ) : (
            <div className="empty-inspector">
              <span className="empty-inspector__title">Nothing selected</span>
              <p>Select a table to inspect its PostgreSQL fields.</p>
            </div>
          )}
        </aside>
      </section>
      {isCodeOpen ? (
        <div
          className="code-overlay"
          role="presentation"
          onMouseDown={() => setIsCodeOpen(false)}
        >
          <section
            className="code-panel"
            role="dialog"
            aria-modal="true"
            aria-label="Generated schema code"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <header className="code-panel__header">
              <div>
                <span className="code-panel__eyebrow">Generated code</span>
                <h2>{currentExport.label}</h2>
              </div>
              <button
                className="icon-button"
                type="button"
                aria-label="Close code panel"
                onClick={() => setIsCodeOpen(false)}
              >
                <X size={18} />
              </button>
            </header>
            <div
              className="export-tabs"
              role="tablist"
              aria-label="Export formats"
            >
              {(Object.keys(exportMetadata) as ExportTarget[]).map((target) => (
                <button
                  className={`export-tab${target === exportTarget ? " is-active" : ""}`}
                  key={target}
                  role="tab"
                  type="button"
                  aria-selected={target === exportTarget}
                  onClick={() => {
                    setExportTarget(target);
                    setCopied(false);
                  }}
                >
                  {exportMetadata[target].label}
                </button>
              ))}
            </div>
            <pre className="code-block">
              <code>{currentCode}</code>
            </pre>
            <footer className="code-panel__footer">
              <span>Generated from the current schema</span>
              <div>
                <button
                  className="button button--quiet"
                  type="button"
                  onClick={downloadCode}
                >
                  <Download size={16} /> Download .{currentExport.extension}
                </button>
                <button
                  className="button button--primary"
                  type="button"
                  onClick={copyCode}
                >
                  {copied ? <Check size={16} /> : <Code2 size={16} />}
                  {copied ? "Copied" : "Copy code"}
                </button>
              </div>
            </footer>
          </section>
        </div>
      ) : null}
    </main>
  );
}

export default App;
