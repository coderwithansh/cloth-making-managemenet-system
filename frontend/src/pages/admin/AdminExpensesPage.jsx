import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Table, Button, Modal, Input, Pagination } from '../../components/ui';
import { Plus, Search } from 'lucide-react';
import toast from 'react-hot-toast';

const EXPENSE_CATEGORIES = [
  'MATERIAL_PURCHASE',
  'RENT',
  'UTILITIES',
  'SALARIES',
  'MAINTENANCE',
  'MARKETING',
  'OTHER',
];

export default function AdminExpensesPage() {
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ description: '', amount: '', category: 'OTHER' });
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [totalExpensesAmount, setTotalExpensesAmount] = useState(0);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      const r = await apiClient.get(`/expenses?${params}`);
      const list = r.data?.data?.expenses || r.data?.data || [];
      setExpenses(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
      setTotalExpensesAmount(
        Number(r.data?.totalExpensesAmount ?? list.reduce((s, e) => s + Number(e.amount || 0), 0))
      );
    } catch {
      toast.error('Failed to load expenses');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/expenses', form);
      toast.success('Expense recorded');
      setShowAdd(false);
      setForm({ description: '', amount: '', category: 'OTHER' });
      fetchExpenses();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    { header: 'Description', key: 'description' },
    { header: 'Category', render: (e) => (e.category || '—').replace(/_/g, ' ') },
    {
      header: 'Amount',
      render: (e) => <span className="text-red-400 font-semibold">₹{Number(e.amount).toLocaleString()}</span>,
    },
    {
      header: 'Date',
      render: (e) => new Date(e.expenseDate || e.createdAt).toLocaleDateString('en-IN'),
    },
  ];

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Operating Expenses</h1>
          <p className="text-slate-400 text-sm mt-1">
            Total: <span className="text-red-400 font-semibold">₹{totalExpensesAmount.toLocaleString()}</span> ({total} entries)
          </p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              placeholder="Search expenses..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-4 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <Button onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" /> Record Expense
          </Button>
        </div>
      </div>
      <Card>
        <Table columns={columns} data={expenses} loading={loading} emptyMessage="No expenses recorded." />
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
          itemLabel="expenses"
        />
      </Card>
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Record Expense">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Description"
            required
            value={form.description}
            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            placeholder="Rent, supplies, etc."
          />
          <Input
            label="Amount (₹)"
            type="number"
            step="0.01"
            min="1"
            required
            value={form.amount}
            onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
            placeholder="0.00"
          />
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
              className="px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c.replace(/_/g, ' ')}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" className="w-full" loading={submitting}>
            Save Expense
          </Button>
        </form>
      </Modal>
    </div>
  );
}
