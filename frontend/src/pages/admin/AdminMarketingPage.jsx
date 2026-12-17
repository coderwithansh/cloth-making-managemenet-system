import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Table, Button, Modal, Input, Badge, Pagination } from '../../components/ui';
import { Plus, Ban } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminMarketingPage() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({
    code: '',
    discountType: 'PERCENTAGE',
    discountValue: '',
    minOrderAmount: '',
    usageLimit: '',
    validTo: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchCoupons = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      const r = await apiClient.get(`/marketing/coupons?${params}`);
      const list = r.data?.data?.coupons || r.data?.data || [];
      setCoupons(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load coupons');
    } finally {
      setLoading(false);
    }
  }, [page, limit]);

  useEffect(() => {
    fetchCoupons();
  }, [fetchCoupons]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/marketing/coupons', {
        code: form.code,
        discountType: form.discountType,
        discountValue: Number(form.discountValue),
        minOrderAmount: form.minOrderAmount ? Number(form.minOrderAmount) : 0,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : undefined,
        validTo: form.validTo,
      });
      toast.success('Coupon created!');
      setShowAdd(false);
      setForm({ code: '', discountType: 'PERCENTAGE', discountValue: '', minOrderAmount: '', usageLimit: '', validTo: '' });
      fetchCoupons();
    } catch (err) {
      toast.error(err.response?.data?.errors?.[0]?.message || err.response?.data?.message || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const deactivateCoupon = async (id) => {
    if (!confirm('Deactivate this coupon?')) return;
    try {
      await apiClient.patch(`/marketing/coupons/${id}/deactivate`);
      toast.success('Coupon deactivated');
      fetchCoupons();
    } catch {
      toast.error('Failed to deactivate coupon');
    }
  };

  const columns = [
    { header: 'Code', render: (c) => <span className="font-mono font-bold text-amber-300">{c.code}</span> },
    {
      header: 'Discount',
      render: (c) =>
        c.discountType === 'PERCENTAGE'
          ? `${c.discountValue}%`
          : `₹${Number(c.discountValue).toLocaleString()}`,
    },
    { header: 'Min Order', render: (c) => (c.minOrderAmount ? `₹${Number(c.minOrderAmount).toLocaleString()}` : '—') },
    { header: 'Usage', render: (c) => `${c.usedCount || 0}/${c.usageLimit || '∞'}` },
    { header: 'Expires', render: (c) => (c.validTo ? new Date(c.validTo).toLocaleDateString('en-IN') : 'Never') },
    {
      header: 'Status',
      render: (c) =>
        c.isActive ? (
          <Badge color="emerald" size="xs">Active</Badge>
        ) : (
          <Badge color="slate" size="xs">Inactive</Badge>
        ),
    },
    {
      header: '',
      render: (c) =>
        c.isActive && (
          <Button size="sm" variant="ghost" className="text-red-400" onClick={() => deactivateCoupon(c.id)} title="Deactivate Coupon">
            <Ban className="w-3.5 h-3.5" />
          </Button>
        ),
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Marketing &amp; Coupons</h1>
          <p className="text-slate-400 text-sm mt-1">{total} coupon(s) configured</p>
        </div>
        <Button onClick={() => setShowAdd(true)}>
          <Plus className="w-4 h-4" /> Create Coupon
        </Button>
      </div>
      <Card>
        <Table columns={columns} data={coupons} loading={loading} emptyMessage="No coupons created." />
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
          itemLabel="coupons"
        />
      </Card>
      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Create Coupon">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input
            label="Coupon Code"
            required
            value={form.code}
            onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            placeholder="SAVE20"
          />
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Type</label>
              <select
                value={form.discountType}
                onChange={(e) => setForm((p) => ({ ...p, discountType: e.target.value }))}
                className="px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none"
              >
                <option value="PERCENTAGE">Percentage</option>
                <option value="FIXED">Fixed Amount</option>
              </select>
            </div>
            <Input
              label="Discount Value"
              type="number"
              required
              min="1"
              value={form.discountValue}
              onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
              placeholder={form.discountType === 'PERCENTAGE' ? '20' : '500'}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Min Order (₹)"
              type="number"
              min="0"
              value={form.minOrderAmount}
              onChange={(e) => setForm((p) => ({ ...p, minOrderAmount: e.target.value }))}
              placeholder="0"
            />
            <Input
              label="Usage Limit"
              type="number"
              min="1"
              value={form.usageLimit}
              onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
              placeholder="Unlimited"
            />
          </div>
          <Input
            label="Valid Until *"
            type="date"
            required
            value={form.validTo}
            onChange={(e) => setForm((p) => ({ ...p, validTo: e.target.value }))}
          />
          <Button type="submit" className="w-full" loading={submitting}>
            Create Coupon
          </Button>
        </form>
      </Modal>
    </div>
  );
}
