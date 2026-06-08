function localKeyForMapping(
  fullPath: string,
  key: string,
  prefix: string,
  fieldMap: Record<string, string>,
): string {
  const mappedPath = fieldMap[fullPath];
  if (!mappedPath) return key;

  if (prefix && mappedPath.startsWith(`${prefix}.`)) {
    return mappedPath.slice(prefix.length + 1);
  }

  if (!prefix && !mappedPath.includes(".")) {
    return mappedPath;
  }

  return key;
}

function renameKeys(
  value: unknown,
  fieldMap: Record<string, string>,
  prefix = "",
): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => renameKeys(item, fieldMap, prefix));
  }

  if (value !== null && typeof value === "object") {
    const input = value as Record<string, unknown>;
    const output: Record<string, unknown> = {};

    for (const [key, nestedValue] of Object.entries(input)) {
      const fullPath = prefix ? `${prefix}.${key}` : key;
      const targetKey = localKeyForMapping(fullPath, key, prefix, fieldMap);
      output[targetKey] = renameKeys(nestedValue, fieldMap, fullPath);
    }

    return output;
  }

  return value;
}

export function normalizeOutput(
  raw: unknown,
  fieldMap: Record<string, string> = {},
): unknown {
  if (!fieldMap || Object.keys(fieldMap).length === 0) {
    return raw;
  }

  if (Array.isArray(raw)) {
    return raw.map((item) => renameKeys(item, fieldMap));
  }

  return renameKeys(raw, fieldMap);
}
