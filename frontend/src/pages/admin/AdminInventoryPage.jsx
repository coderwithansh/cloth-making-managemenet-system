import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Button, Table, Modal, Input, Pagination } from '../../components/ui';
import { Plus, AlertTriangle, Search } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminInventoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ name: '', sku: '', unit: 'meters', quantityInStock: '', reorderLevel: '', costPerUnit: '' });
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      const { data } = await apiClient.get(`/inventory?${params}`);
      const list = data.data?.items || data.data || [];
      setItems(list);
      setTotal(data.pagination?.total ?? list.length);
      setTotalPages(data.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load inventory');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiClient.post('/inventory', {
        name: form.name,
        sku: form.sku || undefined,
        unit: form.unit,
        unitOfMeasure: form.unit,
        quantityInStock: form.quantityInStock ? Number(form.quantityInStock) : 0,
        stockQuantity: form.quantityInStock ? Number(form.quantityInStock) : 0,
        reorderLevel: form.reorderLevel ? Number(form.reorderLevel) : 5,
        minStockLevel: form.reorderLevel ? Number(form.reorderLevel) : 5,
        costPerUnit: form.costPerUnit ? Number(form.costPerUnit) : 0,
        unitCost: form.costPerUnit ? Number(form.costPerUnit) : 0,
      });
      toast.success('Item added!');
      setShowAdd(false);
      setForm({ name: '', sku: '', unit: 'meters', quantityInStock: '', reorderLevel: '', costPerUnit: '' });
      fetchItems();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    } finally {
      setSubmitting(false);
    }
  };

  const columns = [
    {
      header: 'Item',
      render: (i) => (
        <div>
          <div className="font-medium text-slate-200 text-sm">{i.name}</div>
          {i.sku && <div className="text-xs text-slate-500">SKU: {i.sku}</div>}
        </div>
      ),
    },
    {
      header: 'Stock',
      render: (i) => {
        const qty = Number(i.quantityInStock ?? i.stockQuantity ?? 0);
        const reorder = Number(i.reorderLevel ?? i.minStockLevel ?? 0);
        const unit = i.unit || i.unitOfMeasure || 'units';
        const isLow = qty <= reorder;
        return (
          <div className="flex items-center gap-2">
            <span className={`font-bold ${isLow ? 'text-red-400' : 'text-emerald-400'}`}>
              {qty.toFixed(2)}
            </span>
            <span className="text-slate-500 text-xs">{unit}</span>
            {isLow && <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />}
          </div>
        );
      },
    },
    { header: 'Reorder Level', render: (i) => `${i.reorderLevel ?? i.minStockLevel ?? '—'} ${i.unit || i.unitOfMeasure || ''}` },
    { header: 'Cost/Unit', render: (i) => (i.costPerUnit || i.unitCost) ? `₹${Number(i.costPerUnit ?? i.unitCost).toFixed(2)}` : '—' },
    {
      header: 'Value',
      render: (i) => {
        const qty = Number(i.quantityInStock ?? i.stockQuantity ?? 0);
        const cost = Number(i.costPerUnit ?? i.unitCost ?? 0);
        return cost ? `₹${(qty * cost).toFixed(0)}` : '—';
      },
    },
  ];

  const lowStock = items.filter((i) => {
    const qty = Number(i.quantityInStock ?? i.stockQuantity ?? 0);
    const reorder = Number(i.reorderLevel ?? i.minStockLevel ?? 0);
    return qty <= reorder;
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Inventory</h1>
          <p className="text-slate-400 text-sm mt-1">{total} item(s) tracked</p>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              placeholder="Search items or SKU..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9 pr-4 py-2 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <Button onClick={() => setShowAdd(true)}>
            <Plus className="w-4 h-4" /> Add Item
          </Button>
        </div>
      </div>

      {lowStock.length > 0 && (
        <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />
          <div className="text-sm text-amber-300">
            <span className="font-semibold">{lowStock.length} item(s)</span> on this page are at or below reorder level:{' '}
            {lowStock.map((i) => i.name).join(', ')}
          </div>
        </div>
      )}

      <Card>
        <Table columns={columns} data={items} loading={loading} emptyMessage="No inventory items." />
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
          itemLabel="items"
        />
      </Card>

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add Inventory Item">
        <form onSubmit={handleCreate} className="space-y-4">
          <Input label="Item Name" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} placeholder="Silk Fabric" />
          <Input label="SKU (Optional)" value={form.sku} onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value }))} placeholder="SILK-001" />
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Unit</label>
              <select
                value={form.unit}
                onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
                className="px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none"
              >
                {['meters', 'pieces', 'kg', 'liters', 'yards'].map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <Input label="Quantity in Stock" type="number" step="0.01" value={form.quantityInStock} onChange={(e) => setForm((p) => ({ ...p, quantityInStock: e.target.value }))} placeholder="0" />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input label="Reorder Level" type="number" step="0.01" value={form.reorderLevel} onChange={(e) => setForm((p) => ({ ...p, reorderLevel: e.target.value }))} placeholder="10" />
            <Input label="Cost/Unit (₹)" type="number" step="0.01" value={form.costPerUnit} onChange={(e) => setForm((p) => ({ ...p, costPerUnit: e.target.value }))} placeholder="0.00" />
          </div>
          <Button type="submit" className="w-full" loading={submitting}>
            Add Item
          </Button>
        </form>
      </Modal>
    </div>
  );
}
