"use client";

import { useCallback, useMemo, useState } from "react";

/** Row selection state for bulk actions. */
export function useSelection(ids: string[]) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  // Drop selections that are no longer on the page (after deletes or paging).
  const current = useMemo(() => new Set([...selected].filter((id) => ids.includes(id))), [selected, ids]);
  const toggle = useCallback((id: string) => {
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  }, []);
  const all = ids.length > 0 && ids.every((id) => current.has(id));
  const some = current.size > 0 && !all;
  const toggleAll = () => setSelected(all ? new Set() : new Set(ids));
  const clear = () => setSelected(new Set());
  return { selected: current, toggle, toggleAll, all, some, clear };
}

export function Checkbox({ checked, indeterminate, onChange, label }: { checked: boolean; indeterminate?: boolean; onChange: () => void; label: string }) {
  return (
    <input
      type="checkbox"
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = !!indeterminate;
      }}
      onChange={onChange}
      aria-label={label}
      className="h-4 w-4 cursor-pointer rounded-sm border-line-strong accent-ink"
    />
  );
}
