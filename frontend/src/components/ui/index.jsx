import React from 'react';
import { clsx } from 'clsx';

export function Button({ children, variant = 'primary', size = 'md', loading = false, className = '', ...props }) {
  const base = 'inline-flex items-center justify-center font-semibold rounded-xl transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed';
  const variants = {
    primary: 'bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 hover:from-amber-400 hover:to-amber-300 focus:ring-amber-400 shadow-lg shadow-amber-500/20 hover:shadow-amber-400/30 hover:-translate-y-0.5',
    secondary: 'bg-slate-800 text-slate-100 hover:bg-slate-700 border border-slate-700 focus:ring-slate-500',
    danger: 'bg-gradient-to-r from-red-600 to-rose-500 text-white hover:from-red-500 hover:to-rose-400 focus:ring-red-500 shadow-lg shadow-red-500/20',
    ghost: 'text-slate-400 hover:text-slate-100 hover:bg-slate-800 focus:ring-slate-500',
    outline: 'border border-amber-500/50 text-amber-400 hover:bg-amber-500/10 focus:ring-amber-400',
    success: 'bg-gradient-to-r from-emerald-600 to-emerald-500 text-white hover:from-emerald-500 hover:to-emerald-400 focus:ring-emerald-500 shadow-lg shadow-emerald-500/20',
  };
  const sizes = {
    sm: 'px-3 py-1.5 text-xs gap-1.5',
    md: 'px-5 py-2.5 text-sm gap-2',
    lg: 'px-7 py-3.5 text-base gap-2.5',
    xl: 'px-9 py-4 text-lg gap-3',
  };

  return (
    <button
      className={clsx(base, variants[variant], sizes[size], className)}
      disabled={loading || props.disabled}
      {...props}
    >
      {loading && (
        <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      )}
      {children}
    </button>
  );
}

export function Badge({ children, color = 'amber', size = 'sm' }) {
  const colors = {
    amber: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    blue: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    red: 'bg-red-500/10 text-red-400 border-red-500/20',
    slate: 'bg-slate-700/50 text-slate-400 border-slate-600/30',
    purple: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    orange: 'bg-orange-500/10 text-orange-400 border-orange-500/20',
    teal: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    pink: 'bg-pink-500/10 text-pink-400 border-pink-500/20',
  };
  const sizes = { xs: 'px-2 py-0.5 text-xs', sm: 'px-2.5 py-1 text-xs', md: 'px-3 py-1.5 text-sm' };
  return (
    <span className={clsx('inline-flex items-center gap-1 rounded-full border font-medium', colors[color], sizes[size])}>
      {children}
    </span>
  );
}

export function Card({ children, className = '', hover = false }) {
  return (
    <div className={clsx(
      'rounded-2xl bg-slate-800/60 border border-slate-700/60 backdrop-blur-sm shadow-xl',
      hover && 'hover:border-slate-600 hover:-translate-y-0.5 transition-all duration-200 cursor-pointer',
      className
    )}>
      {children}
    </div>
  );
}

export const Input = React.forwardRef(function Input({ label, error, className = '', ...props }, ref) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</label>}
      <input
        ref={ref}
        className={clsx(
          'w-full px-4 py-3 rounded-xl bg-slate-900/80 border text-slate-100 placeholder:text-slate-500 text-sm transition-all duration-200',
          'focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50',
          error ? 'border-red-500/50 focus:ring-red-400/50' : 'border-slate-700/60 hover:border-slate-600',
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
});

export const Select = React.forwardRef(function Select({ label, error, className = '', children, ...props }, ref) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</label>}
      <select
        ref={ref}
        className={clsx(
          'w-full px-4 py-3 rounded-xl bg-slate-900/80 border text-slate-100 text-sm transition-all duration-200',
          'focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50',
          error ? 'border-red-500/50' : 'border-slate-700/60 hover:border-slate-600',
          className
        )}
        {...props}
      >
        {children}
      </select>
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
});

export const Textarea = React.forwardRef(function Textarea({ label, error, className = '', ...props }, ref) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{label}</label>}
      <textarea
        ref={ref}
        className={clsx(
          'w-full px-4 py-3 rounded-xl bg-slate-900/80 border text-slate-100 placeholder:text-slate-500 text-sm transition-all duration-200 resize-none',
          'focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50',
          error ? 'border-red-500/50' : 'border-slate-700/60 hover:border-slate-600',
          className
        )}
        {...props}
      />
      {error && <span className="text-xs text-red-400">{error}</span>}
    </div>
  );
});

export function Spinner({ size = 'md' }) {
  const sizes = { sm: 'w-4 h-4', md: 'w-8 h-8', lg: 'w-12 h-12', xl: 'w-16 h-16' };
  return (
    <svg className={clsx('animate-spin text-amber-400', sizes[size])} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

export function PageLoader() {
  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center">
      <div className="text-center space-y-4">
        <Spinner size="xl" />
        <p className="text-slate-400 text-sm animate-pulse">Loading...</p>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
      <div className="w-16 h-16 rounded-2xl bg-slate-800/80 flex items-center justify-center">
        {Icon && <Icon className="w-8 h-8 text-slate-500" />}
      </div>
      <div>
        <h3 className="text-slate-200 font-semibold text-lg">{title}</h3>
        {description && <p className="text-slate-500 text-sm mt-1">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-lg' }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm" />
      <div
        className={clsx(
          'relative w-full flex flex-col max-h-[90vh] rounded-2xl bg-slate-800 border border-slate-700/60 shadow-2xl overflow-hidden',
          maxWidth
        )}
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-700/60 shrink-0 bg-slate-800">
          <h2 className="text-lg font-semibold text-slate-100">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-100 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto flex-1">{children}</div>
      </div>
    </div>
  );
}

export function StatusPill({ status }) {
  const map = {
    PENDING: { label: 'Pending', color: 'amber' },
    CONFIRMED: { label: 'Confirmed', color: 'blue' },
    CUTTING: { label: 'Cutting', color: 'purple' },
    IN_STITCHING: { label: 'Stitching', color: 'orange' },
    FINISHING: { label: 'Finishing', color: 'teal' },
    QUALITY_CHECK: { label: 'QC', color: 'pink' },
    READY_FOR_DELIVERY: { label: 'Ready', color: 'emerald' },
    DELIVERED: { label: 'Delivered', color: 'emerald' },
    CANCELLED: { label: 'Cancelled', color: 'red' },
    APPROVED: { label: 'Approved', color: 'emerald' },
    VERIFIED: { label: 'Approved', color: 'emerald' },
    REJECTED: { label: 'Rejected', color: 'red' },
    UNDER_REVIEW: { label: 'Under Review', color: 'amber' },
    PENDING_VERIFICATION: { label: 'Under Review', color: 'amber' },
    IN_PROGRESS: { label: 'In Progress', color: 'blue' },
    COMPLETED: { label: 'Completed', color: 'emerald' },
    PAID: { label: 'Paid', color: 'emerald' },
    PARTIAL: { label: 'Partial', color: 'orange' },
    UNPAID: { label: 'Unpaid', color: 'red' },
    ACTIVE: { label: 'Active', color: 'emerald' },
    INACTIVE: { label: 'Inactive', color: 'slate' },
  };
  const { label, color } = map[status] || { label: status, color: 'slate' };
  return <Badge color={color}>{label}</Badge>;
}

export function Table({ columns, data, loading, emptyMessage = 'No data found.' }) {
  if (loading) return (
    <div className="flex justify-center py-16"><Spinner /></div>
  );
  if (!data?.length) return (
    <div className="text-center py-16 text-slate-500 text-sm">{emptyMessage}</div>
  );
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-700/60">
            {columns.map((col, i) => (
              <th key={i} className="px-4 py-3 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-700/40">
          {data.map((row, i) => (
            <tr key={row.id || i} className="hover:bg-slate-700/20 transition-colors">
              {columns.map((col, j) => (
                <td key={j} className="px-4 py-3 text-slate-300">
                  {col.render ? col.render(row) : row[col.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page = 1,
  totalPages = 1,
  total = 0,
  limit = 15,
  onPageChange,
  onLimitChange,
  itemLabel = 'records',
}) {
  const computedTotalPages = Math.max(1, totalPages || Math.ceil(total / limit) || 1);
  if (!total || total <= 0) return null;

  const start = (page - 1) * limit + 1;
  const end = Math.min(page * limit, total);

  // Compute page window with ellipses
  const getPageNumbers = () => {
    if (computedTotalPages <= 7) {
      return Array.from({ length: computedTotalPages }, (_, idx) => idx + 1);
    }
    const pages = [1];
    if (page > 3) pages.push('...');
    for (let p = Math.max(2, page - 1); p <= Math.min(computedTotalPages - 1, page + 1); p++) {
      pages.push(p);
    }
    if (page < computedTotalPages - 2) pages.push('...');
    pages.push(computedTotalPages);
    return pages;
  };

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 border-t border-slate-700/50 bg-slate-900/30 text-xs">
      <div className="flex items-center gap-3 text-slate-400">
        <span>
          Showing <span className="font-semibold text-slate-200">{start}</span>–
          <span className="font-semibold text-slate-200">{end}</span> of{' '}
          <span className="font-semibold text-amber-300">{total}</span> {itemLabel}
        </span>
        {onLimitChange && (
          <select
            value={limit}
            onChange={(e) => onLimitChange(Number(e.target.value))}
            className="px-2 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs focus:outline-none focus:ring-1 focus:ring-amber-400/50"
          >
            {[10, 15, 25, 50].map((size) => (
              <option key={size} value={size}>
                {size} / page
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="flex items-center gap-1 flex-wrap">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-700/60 bg-slate-800/80 text-slate-300 hover:text-amber-300 hover:border-amber-500/40 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          Prev
        </button>

        {getPageNumbers().map((p, idx) =>
          p === '...' ? (
            <span key={`ellipsis-${idx}`} className="px-2 text-slate-500">
              ...
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={clsx(
                'min-w-[30px] px-2 py-1.5 rounded-lg border font-medium transition-colors',
                p === page
                  ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                  : 'border-slate-700/40 bg-slate-800/40 text-slate-400 hover:text-slate-200 hover:border-slate-600'
              )}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          disabled={page >= computedTotalPages}
          onClick={() => onPageChange(page + 1)}
          className="px-2.5 py-1.5 rounded-lg border border-slate-700/60 bg-slate-800/80 text-slate-300 hover:text-amber-300 hover:border-amber-500/40 disabled:opacity-40 disabled:pointer-events-none transition-colors"
        >
          Next
        </button>
      </div>
    </div>
  );
}
