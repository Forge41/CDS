import { dirname, join } from "node:path";
import type { CapabilitySpec, RunResult } from "./types.js";
import {
  inferSchemaFromData,
  loadDto,
  loadRenderContract,
} from "./dto-loader.js";

export function enrichForRender(
  result: RunResult,
  capability: CapabilitySpec,
  specDir: string,
): RunResult {
  const enriched: RunResult = { ...result };

  if (capability.output.render) {
    enriched.render = capability.output.render;

    if (capability.output.render.contract) {
      const contractPath = join(
        dirname(capability.path),
        capability.output.render.contract,
      );
      enriched.render_contract = loadRenderContract(specDir, contractPath);
    }
  }

  if (capability.output.produces) {
    try {
      enriched.schema = loadDto(specDir, capability.output.produces);
    } catch {
      enriched.schema = inferSchemaFromData(result.data);
    }
  } else if (Array.isArray(result.data)) {
    enriched.schema = inferSchemaFromData(result.data);
  }

  return enriched;
}
