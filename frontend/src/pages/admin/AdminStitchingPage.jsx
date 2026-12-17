import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Table, StatusPill, Pagination } from '../../components/ui';
import toast from 'react-hot-toast';

export default function AdminStitchingPage() {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (statusFilter) params.set('status', statusFilter);
      const r = await apiClient.get(`/stitching?${params}`);
      const list = r.data?.data?.tasks || r.data?.data || [];
      setTasks(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load stitching tasks');
    } finally {
      setLoading(false);
    }
  }, [page, limit, statusFilter]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  const columns = [
    {
      header: 'Order',
      render: (t) => (
        <span className="text-xs font-mono font-medium text-slate-200">
          {t.order?.orderNumber || t.orderItem?.design?.name || t.id?.slice(-8)}
        </span>
      ),
    },
    {
      header: 'Stage',
      render: (t) => <span className="text-xs font-semibold text-amber-300">{t.stage || '—'}</span>,
    },
    { header: 'Tailor', render: (t) => t.assignedTailorName || t.tailor?.name || '—' },
    { header: 'Status', render: (t) => <StatusPill status={t.status || 'PENDING'} /> },
    {
      header: 'Assigned',
      render: (t) =>
        t.assignedAt
          ? new Date(t.assignedAt).toLocaleDateString('en-IN')
          : t.createdAt
          ? new Date(t.createdAt).toLocaleDateString('en-IN')
          : '—',
    },
    {
      header: 'Completed',
      render: (t) => (t.completedAt ? new Date(t.completedAt).toLocaleDateString('en-IN') : '—'),
    },
    {
      header: 'Notes',
      render: (t) => <span className="text-xs text-slate-500 truncate max-w-32 block">{t.notes || '—'}</span>,
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Stitching Operations</h1>
          <p className="text-slate-400 text-sm mt-1">{total} stitching task(s) tracked</p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3.5 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">All Statuses</option>
          {['PENDING', 'IN_PROGRESS', 'COMPLETED'].map((s) => (
            <option key={s} value={s}>
              {s.replace(/_/g, ' ')}
            </option>
          ))}
        </select>
      </div>
      <Card>
        <Table columns={columns} data={tasks} loading={loading} emptyMessage="No stitching tasks found." />
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(newLimit) => {
            setLimit(newLimit);
            setPage(1);
          }}
          itemLabel="tasks"
        />
      </Card>
    </div>
  );
}
