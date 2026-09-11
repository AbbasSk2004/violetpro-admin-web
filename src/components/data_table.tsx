import {
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export interface Column<T> {
  key: string;
  header: ReactNode;
  /** Render the cell for a row. */
  render: (row: T) => ReactNode;
  /** Value used for sorting; omit for non-sortable columns. */
  sortValue?: (row: T) => string | number;
  /** Value used for the global search filter. */
  searchValue?: (row: T) => string;
}

/** Entries-per-page options offered by the table footer dropdown. */
export const PER_PAGE_OPTIONS = [10, 25, 50, 100];

interface DataTableProps<T> {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => number | string;
  loading?: boolean;
  emptyMessage?: string;
  searchPlaceholder?: string;
  pageSize?: number;
  toolbar?: ReactNode;
  /**
   * Render a leading "#" column with a continuous row counter
   * (1, 2, 3… — page 2 continues at 11, 12, 13…). Use this instead of a
   * custom "#" column rendering raw database ids: those leak internal
   * backend state and are meaningless to admins.
   */
  showRowNumbers?: boolean;

  // ── Server-side pagination mode ──
  // Pass this group to move pagination to the server: rows must then be
  // only the current page's slice and every footer control re-fetches
  // through the callbacks instead of slicing locally.
  currentPage?: number;
  perPage?: number;
  totalRows?: number;
  onPageChange?: (page: number) => void;
  onPerPageChange?: (perPage: number) => void;
}

type SortDir = 'asc' | 'desc';

/**
 * Data table with two pagination modes:
 *
 * - CLIENT mode (default, legacy Simple-DataTables parity): global search,
 *   column sort and page slicing all run locally over the full array.
 * - SERVER mode (currentPage + totalRows + onPageChange supplied): search
 *   stays client-side over the current page's rows, while page math,
 *   "Showing X to Y of Z entries" and the entries-per-page dropdown are
 *   driven by API metadata — each interaction triggers a new server fetch.
 *
 * `showRowNumbers` renders the leading "#" column with a pagination-aware
 * sequential counter — the ONLY sanctioned way to number rows (never raw
 * database ids).
 */
export function DataTable<T>({
  columns,
  rows,
  rowKey,
  loading = false,
  emptyMessage = 'No records found.',
  searchPlaceholder = 'Search…',
  pageSize = 10,
  toolbar,
  showRowNumbers = false,
  currentPage,
  perPage,
  totalRows,
  onPageChange,
  onPerPageChange,
}: DataTableProps<T>) {
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDir>('asc');
  const [page, setPage] = useState(1);

  const serverPaginated =
    currentPage !== undefined
    && totalRows !== undefined
    && onPageChange !== undefined;

  const searchable = useMemo(
    () => columns.filter((c) => c.searchValue),
    [columns],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) =>
      searchable.some((c) => (c.searchValue!(row) ?? '').toLowerCase().includes(q)),
    );
  }, [rows, search, searchable]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const column = columns.find((c) => c.key === sortKey);
    if (!column?.sortValue) return filtered;

    const copy = [...filtered];
    copy.sort((a, b) => {
      const av = column.sortValue!(a);
      const bv = column.sortValue!(b);
      if (av === bv) return 0;
      const cmp = av > bv ? 1 : -1;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDir, columns]);

  // ── Page math ──
  // SERVER mode: the API owns the totals; from/to derive from meta.
  // CLIENT mode: slice locally like before.
  const serverPerPage = perPage ?? pageSize;
  const serverTotalPages = Math.max(1, Math.ceil((totalRows ?? 0) / serverPerPage));
  const safeServerPage = Math.min(Math.max(1, currentPage ?? 1), serverTotalPages);

  const clientTotalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, clientTotalPages);
  const pageRows = serverPaginated
    ? sorted
    : sorted.slice((safePage - 1) * pageSize, safePage * pageSize);

  // Continuous "#" counter: a plain array index would restart at 1 on
  // every page, so offset by the rows preceding the current page —
  // displayNumber = ((currentPage - 1) * perPage) + arrayIndex + 1.
  const rowNumberOffset = serverPaginated
    ? (safeServerPage - 1) * serverPerPage
    : (safePage - 1) * pageSize;
  const columnCount = columns.length + (showRowNumbers ? 1 : 0);

  const toggleSort = (column: Column<T>) => {
    if (!column.sortValue) return;
    if (sortKey === column.key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(column.key);
      setSortDir('asc');
    }
  };

  // "Showing X to Y of Z entries" (server) / record count (client).
  const total = serverPaginated ? (totalRows ?? 0) : sorted.length;
  const from = serverPaginated
    ? total === 0 ? 0 : (safeServerPage - 1) * serverPerPage + 1
    : total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const to = serverPaginated
    ? Math.min(safeServerPage * serverPerPage, total)
    : Math.min(safePage * pageSize, total);

  const goToServerPage = (next: number) => {
    if (next < 1 || next > serverTotalPages) return;
    onPageChange!(next);
  };

  const changeServerPerPage = (nextPerPage: number) => {
    onPerPageChange?.(nextPerPage);
    // New per-page shrinks last_page; never stay on a page that no
    // longer exists. The parent refetches via onPerPageChange.
    if (currentPage !== undefined) {
      const maxPage = Math.max(1, Math.ceil((totalRows ?? 0) / nextPerPage));
      if (currentPage > maxPage) onPageChange!(maxPage);
    }
  };

  return (
    <div className="vp-table-card">
      <div className="vp-table-toolbar">
        <input
          type="search"
          className="vp-input vp-table-search"
          placeholder={searchPlaceholder}
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          aria-label="Search table"
        />
        {toolbar}
      </div>

      <div className="vp-table-scroll">
        <table className="vp-table">
          <thead>
            <tr>
              {showRowNumbers && <th>#</th>}
              {columns.map((column) => (
                <th
                  key={column.key}
                  className={column.sortValue ? 'vp-sortable' : undefined}
                  onClick={() => toggleSort(column)}
                  aria-sort={
                    sortKey === column.key
                      ? sortDir === 'asc'
                        ? 'ascending'
                        : 'descending'
                      : undefined
                  }
                >
                  {column.header}
                  {column.sortValue && (
                    <span className="vp-sort-icon">
                      {sortKey === column.key ? (sortDir === 'asc' ? '▲' : '▼') : '↕'}
                    </span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={columnCount} className="vp-table-state">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && pageRows.length === 0 && (
              <tr>
                <td colSpan={columnCount} className="vp-table-state">
                  {emptyMessage}
                </td>
              </tr>
            )}
            {!loading &&
              pageRows.map((row, arrayIndex) => (
                <tr key={rowKey(row)}>
                  {showRowNumbers && <td>{rowNumberOffset + arrayIndex + 1}</td>}
                  {columns.map((column) => (
                    <td key={column.key}>{column.render(row)}</td>
                  ))}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      <div className="vp-table-footer">
        {serverPaginated ? (
          <div className="vp-table-footer-left">
            <label className="vp-table-count vp-per-page">
              <span>Entries per page</span>
              <select
                className="vp-input vp-select"
                value={serverPerPage}
                onChange={(e) => changeServerPerPage(Number(e.target.value))}
                aria-label="Entries per page"
              >
                {PER_PAGE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
            <span className="vp-table-count">
              Showing {from} to {to} of {total} entries
            </span>
          </div>
        ) : (
          <span className="vp-table-count">
            {sorted.length} record{sorted.length === 1 ? '' : 's'}
          </span>
        )}

        {serverPaginated ? (
          <div className="vp-pagination">
            <button
              type="button"
              className="vp-btn vp-btn-ghost vp-btn-sm"
              disabled={safeServerPage <= 1}
              onClick={() => goToServerPage(safeServerPage - 1)}
            >
              Previous
            </button>
            <span className="vp-pagination-status">
              {safeServerPage} / {serverTotalPages}
            </span>
            <button
              type="button"
              className="vp-btn vp-btn-ghost vp-btn-sm"
              disabled={safeServerPage >= serverTotalPages}
              onClick={() => goToServerPage(safeServerPage + 1)}
            >
              Next
            </button>
          </div>
        ) : (
          clientTotalPages > 1 && (
            <div className="vp-pagination">
              <button
                type="button"
                className="vp-btn vp-btn-ghost vp-btn-sm"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <span className="vp-pagination-status">
                {safePage} / {clientTotalPages}
              </span>
              <button
                type="button"
                className="vp-btn vp-btn-ghost vp-btn-sm"
                disabled={safePage >= clientTotalPages}
                onClick={() => setPage((p) => Math.min(clientTotalPages, p + 1))}
              >
                Next
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
