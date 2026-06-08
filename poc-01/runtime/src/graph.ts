import type { CapabilityGraphEdge, CapabilitySpec } from "./types.js";

export function buildTypeGraph(
  capabilities: CapabilitySpec[],
): CapabilityGraphEdge[] {
  const edges: CapabilityGraphEdge[] = [];

  const producers = new Map<string, string[]>();
  for (const cap of capabilities) {
    const dto = cap.output.produces;
    if (!dto) continue;
    const list = producers.get(dto) ?? [];
    list.push(cap.id);
    producers.set(dto, list);
  }

  for (const consumer of capabilities) {
    if (!consumer.consumes || !consumer.pass) continue;

    const sources = producers.get(consumer.consumes) ?? [];
    for (const from of sources) {
      if (from === consumer.id) continue;
      edges.push({
        from,
        to: consumer.id,
        via: consumer.consumes,
        pass: consumer.pass,
        destructive: consumer.destructive,
        review_required: consumer.review_required,
      });
    }
  }

  return edges;
}

export function actionsFrom(
  edges: CapabilityGraphEdge[],
  capabilityId: string,
): CapabilityGraphEdge[] {
  return edges.filter((edge) => edge.from === capabilityId);
}
