export interface DtoField {
  name: string;
  type: string;
  role?: string;
  description?: string;
  values?: string[];
  fields?: DtoField[];
}

export interface DtoSchema {
  name: string;
  description?: string;
  fields: DtoField[];
}

export interface TableRenderConfig {
  layout: string;
  contract?: string;
  sort_default?: string;
  sort_direction?: "asc" | "desc";
  row_clickable?: boolean;
}

export interface RenderContract {
  name: string;
  layout: string;
  roles: Record<string, Record<string, unknown>>;
  defaults?: Record<string, unknown>;
}

export interface CapabilityGraphEdge {
  from: string;
  to: string;
  via: string;
  pass: string;
  destructive?: boolean;
  review_required?: boolean;
}

export interface CdsTablePayload {
  capability_id: string;
  output_type: string;
  produces: string | null;
  data: unknown;
  render?: TableRenderConfig;
  schema?: DtoSchema;
  render_contract?: RenderContract;
  available_actions?: CapabilityGraphEdge[];
}

export interface TableColumn {
  key: string;
  label: string;
  role?: string;
  sortable: boolean;
}
