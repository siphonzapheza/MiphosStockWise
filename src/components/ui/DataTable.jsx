import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import Spinner from './Spinner'

export default function DataTable({ columns, rows, emptyState, rowKey, loading, sort, onSortChange }) {
  if (loading) {
    return (
      <div className="flex justify-center px-5 py-12">
        <Spinner size={6} />
      </div>
    )
  }
  if (!rows.length && emptyState) {
    return emptyState
  }

  const handleSort = (col) => {
    if (!onSortChange) return
    if (sort?.key === col.key) {
      onSortChange({ key: col.key, asc: !sort.asc })
    } else {
      onSortChange({ key: col.key, asc: true })
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {columns.map((col) => (
              <th key={col.key} scope="col" className={`px-5 py-3 ${col.className || ''}`}>
                {col.sortable && onSortChange ? (
                  <button
                    type="button"
                    onClick={() => handleSort(col)}
                    className="inline-flex items-center gap-1 uppercase tracking-wide transition-colors hover:text-slate-800"
                  >
                    {col.header}
                    {sort?.key === col.key ? (
                      sort.asc ? (
                        <ArrowUp className="h-3.5 w-3.5" />
                      ) : (
                        <ArrowDown className="h-3.5 w-3.5" />
                      )
                    ) : (
                      <ArrowUpDown className="h-3 w-3 opacity-40" />
                    )}
                  </button>
                ) : (
                  col.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row, i) => (
            <tr key={rowKey ? rowKey(row) : i} className="transition-colors hover:bg-slate-50">
              {columns.map((col) => (
                <td key={col.key} className={`px-5 py-3.5 ${col.className || ''}`}>
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
