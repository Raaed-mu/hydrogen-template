import { useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { cx } from '../../lib/format';
import { EmptyState } from './States';

export interface Column<T> {
  key: string;
  header: ReactNode;
  width: number | string;
  render: (row: T) => ReactNode;
  sort?: (a: T, b: T) => number;
  align?: 'left' | 'right' | 'center';
}

export function VirtualTable<T>({
  rows, columns, rowHeight = 40, onRowClick, rowKey, empty, initialSort, selected, onToggle, onToggleAll, footer, maxRows
}: {
  rows: T[];
  columns: Column<T>[];
  rowHeight?: number;
  onRowClick?: (row: T) => void;
  rowKey: (row: T) => string | number;
  empty?: ReactNode;
  initialSort?: { key: string; dir: 1 | -1 };
  selected?: Set<string | number>;
  onToggle?: (key: string | number) => void;
  onToggleAll?: (keys: (string | number)[], on: boolean) => void;
  footer?: ReactNode;
  maxRows?: number;
}) {
  const [sort, setSort] = useState(initialSort ?? null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewport, setViewport] = useState(600);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    if (!col?.sort) return rows;
    return [...rows].sort((a, b) => col.sort!(a, b) * sort.dir);
  }, [rows, sort, columns]);

  const limited = maxRows ? sorted.slice(0, maxRows) : sorted;
  const total = limited.length;
  const overscan = 8;
  const start = Math.max(0, Math.floor(scrollTop / rowHeight) - overscan);
  const end = Math.min(total, Math.ceil((scrollTop + viewport) / rowHeight) + overscan);
  const visible = limited.slice(start, end);
  const allKeys = limited.map(rowKey);
  const allOn = !!selected && allKeys.length > 0 && allKeys.every((k) => selected.has(k));

  const toggleSort = (c: Column<T>) => {
    if (!c.sort) return;
    setSort((s) => (s && s.key === c.key ? { key: c.key, dir: (s.dir * -1) as 1 | -1 } : { key: c.key, dir: -1 }));
  };

  const cell = (c: Column<T>) => ({ width: c.width, flex: typeof c.width === 'string' && c.width.endsWith('fr') ? `${parseFloat(c.width)} 1 0` : 'none', justifyContent: c.align === 'right' ? 'flex-end' : c.align === 'center' ? 'center' : undefined, textAlign: c.align } as React.CSSProperties);

  return (
    <div className="table-wrap" role="table" aria-rowcount={total}>
      <div className="vt-head" role="row">
        {selected && (
          <div className="th" style={{ width: 32, flex: 'none' }}>
            <input type="checkbox" className="checkbox" checked={allOn} onChange={() => onToggleAll?.(allKeys, !allOn)} aria-label="Select all rows" />
          </div>
        )}
        {columns.map((c) => (
          <button key={c.key} role="columnheader" className={cx('th', c.sort && 'sortable', sort?.key === c.key && 'sorted')} style={cell(c)} onClick={() => toggleSort(c)} disabled={!c.sort} aria-sort={sort?.key === c.key ? (sort.dir === 1 ? 'ascending' : 'descending') : undefined}>
            {c.header}
            {sort?.key === c.key && (sort.dir === 1 ? <ArrowUp size={11} /> : <ArrowDown size={11} />)}
          </button>
        ))}
      </div>
      <div
        className="vt-body"
        ref={(el) => {
          bodyRef.current = el;
          if (el) {
            const h = Math.min(el.clientHeight || 600, Math.max(600, window.innerHeight * 1.5));
            if (Math.abs(h - viewport) > 4) setViewport(h);
          }
        }}
        onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
      >
        {total === 0 ? (
          empty ?? <EmptyState title="No matching records" message="Adjust filters or clear the search to see results." />
        ) : (
          <div style={{ height: total * rowHeight, position: 'relative' }}>
            {visible.map((r, i) => {
              const k = rowKey(r);
              return (
                <div
                  key={k}
                  role="row"
                  className={cx('vt-row', onRowClick && 'clickable', selected?.has(k) && 'selected')}
                  style={{ top: (start + i) * rowHeight, height: rowHeight }}
                  onClick={() => onRowClick?.(r)}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && onRowClick) onRowClick(r);
                  }}
                >
                  {selected && (
                    <div className="td" style={{ width: 32, flex: 'none' }} onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" className="checkbox" checked={selected.has(k)} onChange={() => onToggle?.(k)} aria-label="Select row" />
                    </div>
                  )}
                  {columns.map((c) => (
                    <div key={c.key} role="cell" className="td" style={{ ...cell(c), display: 'flex', alignItems: 'center', gap: 6 }}>
                      {c.render(r)}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}
      </div>
      {footer && <div className="vt-foot">{footer}</div>}
    </div>
  );
}
