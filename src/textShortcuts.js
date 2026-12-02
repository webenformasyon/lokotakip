export const maintenanceLabel = "Bakım Yaklaşıyor";
export const maintenanceTemplate = `${maintenanceLabel} (KB km)`;
export const maintenanceCursorOffset = `${maintenanceLabel} (KB`.length;

export function insertTextAtSelection(value, textarea, text, cursorOffset = text.length) {
  const start = textarea?.selectionStart ?? value.length;
  const end = textarea?.selectionEnd ?? start;
  const before = value.slice(0, start);
  const after = value.slice(end);
  const prefix = before && !/\s$/.test(before) ? " " : "";
  const suffix = after && !/^\s/.test(after) ? " " : "";

  return {
    value: `${before}${prefix}${text}${suffix}${after}`,
    cursor: before.length + prefix.length + cursorOffset,
  };
}
