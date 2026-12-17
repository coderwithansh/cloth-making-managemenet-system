import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Table, Badge, Pagination } from '../../components/ui';
import { Search } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      const r = await apiClient.get(`/auth/customers?${params}`);
      const list = r.data?.data?.customers || r.data?.data || [];
      setCustomers(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const columns = [
    {
      header: 'Name',
      render: (c) => (
        <div>
          <div className="font-medium text-slate-200 text-sm">
            {c.name || `${c.firstName || ''} ${c.lastName || ''}`.trim() || 'Customer'}
          </div>
          <div className="text-xs text-slate-500">{c.email}</div>
        </div>
      ),
    },
    { header: 'Phone', render: (c) => c.phone || '—' },
    { header: 'Orders', render: (c) => c._count?.orders ?? '—' },
    { header: 'Measurements', render: (c) => c._count?.measurements ?? '—' },
    { header: 'Joined', render: (c) => new Date(c.createdAt).toLocaleDateString('en-IN') },
    {
      header: 'Status',
      render: (c) =>
        c.isActive !== false ? (
          <Badge color="emerald" size="xs">Active</Badge>
        ) : (
          <Badge color="red" size="xs">Inactive</Badge>
        ),
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Customers</h1>
          <p className="text-slate-400 text-sm mt-1">{total} registered customer(s)</p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search customers..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </div>
      </div>
      <Card>
        <Table columns={columns} data={customers} loading={loading} emptyMessage="No customers found." />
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
          itemLabel="customers"
        />
      </Card>
    </div>
  );
}
