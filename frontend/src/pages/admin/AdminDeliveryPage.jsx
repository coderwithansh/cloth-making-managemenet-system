import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Table, StatusPill, Pagination } from '../../components/ui';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminDeliveryPage() {
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchDeliveries = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      if (statusFilter) params.set('status', statusFilter);
      const r = await apiClient.get(`/delivery?${params}`);
      const list = r.data?.data?.deliveries || r.data?.data || [];
      setDeliveries(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load deliveries');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    fetchDeliveries();
  }, [fetchDeliveries]);

  const columns = [
    {
      header: 'Order #',
      render: (d) => (
        <span className="font-mono text-xs text-amber-300">
          {d.order?.orderNumber || d.orderId?.slice(-8)}
        </span>
      ),
    },
    {
      header: 'Customer',
      render: (d) =>
        d.order?.customer?.name ||
        `${d.order?.customer?.firstName || ''} ${d.order?.customer?.lastName || ''}`.trim() ||
        '—',
    },
    {
      header: 'Type',
      render: (d) => (
        <span className="capitalize text-xs">
          {(d.deliveryMode || d.deliveryType || 'STORE_PICKUP').replace(/_/g, ' ')}
        </span>
      ),
    },
    { header: 'Status', render: (d) => <StatusPill status={d.status} /> },
    { header: 'Tracking', render: (d) => d.trackingNumber || '—' },
    {
      header: 'Scheduled',
      render: (d) =>
        d.scheduledDate || d.order?.expectedCompletionDate
          ? new Date(d.scheduledDate || d.order.expectedCompletionDate).toLocaleDateString('en-IN')
          : '—',
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Delivery Management</h1>
          <p className="text-slate-400 text-sm mt-1">
            {total} delivery record(s) tracked
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              placeholder="Search order / customer..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-4 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          >
            <option value="">All Statuses</option>
            {['PENDING', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'READY_FOR_PICKUP'].map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>
      </div>
      <Card>
        <Table columns={columns} data={deliveries} loading={loading} emptyMessage="No deliveries found." />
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
          itemLabel="deliveries"
        />
      </Card>
    </div>
  );
}
