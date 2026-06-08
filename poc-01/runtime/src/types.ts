export interface TableRenderConfig {
  layout: string;
  contract?: string;
  sort_default?: string;
  sort_direction?: "asc" | "desc";
  row_clickable?: boolean;
}

export interface CapabilityOutput {
  type: string;
  produces: string | null;
  render?: TableRenderConfig;
}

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

export interface RenderContract {
  name: string;
  layout: string;
  roles: Record<string, Record<string, unknown>>;
  defaults?: Record<string, unknown>;
}

export interface InputField {
  name: string;
  type: string;
  required?: boolean;
  default?: unknown;
  values?: string[];
  description?: string;
}

export interface CapabilitySpec {
  id: string;
  name: string;
  description: string;
  domain: string;
  path: string;
  input: InputField[];
  output: CapabilityOutput;
  consumes?: string;
  pass?: string;
  destructive?: boolean;
  review_required?: boolean;
  audit_trail?: boolean;
  errors: Array<{
    code: string;
    recoverable?: boolean;
    recovery?: string;
    description?: string;
    required_scope?: string;
  }>;
}

export interface AdapterCapability {
  args: string[];
  flags?: Record<string, string>;
  positional?: string[];
  output_flag?: string;
  output_fields?: string[];
  field_map?: Record<string, string>;
  method_flags?: Record<string, string[]>;
  method_input?: string;
  exit_codes?: Record<number, string>;
}

export interface CliAdapter {
  name: string;
  type: string;
  binary: string;
  auth?: { check: string; recover: string };
  capabilities: Record<string, AdapterCapability>;
}

export interface CapabilityGraphEdge {
  from: string;
  to: string;
  via: string;
  pass: string;
  destructive?: boolean;
  review_required?: boolean;
}

export interface RunResult {
  capability_id: string;
  output_type: string;
  produces: string | null;
  data: unknown;
  render?: TableRenderConfig;
  schema?: DtoSchema;
  render_contract?: RenderContract;
  available_actions?: CapabilityGraphEdge[];
}

export interface CdsError {
  code: string;
  recoverable?: boolean;
  recovery?: string;
  description?: string;
  exit_code: number;
  stderr: string;
}

export class CdsExecutionError extends Error {
  constructor(public readonly cdsError: CdsError) {
    super(cdsError.code);
    this.name = "CdsExecutionError";
  }
}

export class CdsReviewRequiredError extends Error {
  constructor(
    public readonly capabilityId: string,
    message: string,
  ) {
    super(message);
    this.name = "CdsReviewRequiredError";
  }
}
