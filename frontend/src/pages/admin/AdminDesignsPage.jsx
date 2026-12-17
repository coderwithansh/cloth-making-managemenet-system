import React, { useState, useEffect, useCallback } from 'react';
import apiClient, { resolveMediaUrl } from '../../api/axiosClient';
import { Card, Button, Spinner, EmptyState, Badge, Modal, Input, Textarea, Table, Pagination } from '../../components/ui';
import { Layers, Plus, Edit3, Trash2, Search, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import toast from 'react-hot-toast';

const schema = z.object({
  name: z.string().min(2, 'Design name must be at least 2 characters'),
  sku: z.string().min(3, 'SKU must be at least 3 characters'),
  categoryId: z.string().min(1, 'Category is required'),
  subcategoryId: z.string().optional(),
  stitchingPrice: z.coerce.number().min(0, 'Stitching price must be positive'),
  estimatedDays: z.coerce.number().int().min(1, 'Estimated turnaround must be at least 1 day').default(3),
  description: z.string().optional(),
});

export default function AdminDesignsPage() {
  const [designs, setDesigns] = useState([]);
  const [categories, setCategories] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchDesigns = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(limit), page: String(page) });
      if (search) params.set('search', search);
      if (categoryId) params.set('categoryId', categoryId);
      const { data } = await apiClient.get(`/designs?${params}`);
      setDesigns(data.data?.designs || []);
      const pag = data.data?.pagination;
      setTotal(pag?.total ?? (data.data?.designs?.length || 0));
      setTotalPages(pag?.totalPages ?? 1);
    } catch { toast.error('Failed to load designs'); }
    finally { setLoading(false); }
  }, [search, categoryId, page, limit]);

  useEffect(() => {
    apiClient
      .get('/categories')
      .then(r => {
        const cats = r.data?.data?.categories || (Array.isArray(r.data?.data) ? r.data.data : []);
        setCategories(cats);
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => { fetchDesigns(); }, [fetchDesigns]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this design?')) return;
    try {
      await apiClient.delete(`/designs/${id}`);
      toast.success('Design deleted');
      fetchDesigns();
    } catch { toast.error('Failed to delete'); }
  };

  const openEdit = (design) => {
    setEditing(design);
    setShowForm(true);
  };

  const columns = [
    { header: 'Design', render: d => (
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-700/60 shrink-0">
          {d.images?.[0]?.imageUrl || d.images?.[0] ? (
            <img src={resolveMediaUrl(d.images?.[0]?.imageUrl || d.images?.[0])} alt={d.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center"><Layers className="w-4 h-4 text-slate-500" /></div>
          )}
        </div>
        <div>
          <div className="text-sm font-medium text-slate-200">{d.name}</div>
          <div className="text-xs text-slate-500">SKU: {d.sku}</div>
        </div>
      </div>
    )},
    { header: 'Category', render: d => <span className="text-xs">{d.category?.name}</span> },
    { header: 'Price', render: d => <span className="text-amber-300 font-bold">₹{Number(d.stitchingPrice).toLocaleString()}</span> },
    { header: 'Est. Days', render: d => `${d.estimatedDays}d` },
    { header: 'Actions', render: d => (
      <div className="flex gap-2">
        <Button size="sm" variant="ghost" onClick={() => openEdit(d)}><Edit3 className="w-3.5 h-3.5" /></Button>
        <Button size="sm" variant="ghost" onClick={() => handleDelete(d.id)} className="text-red-400 hover:text-red-300"><Trash2 className="w-3.5 h-3.5" /></Button>
      </div>
    )},
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Design Manager</h1>
          <p className="text-slate-400 text-sm mt-1">{total} designs in catalog</p>
        </div>
        <Button onClick={() => { setEditing(null); setShowForm(true); }}>
          <Plus className="w-4 h-4" /> Add Design
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search designs..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </div>
        <select
          value={categoryId}
          onChange={e => { setCategoryId(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">All Categories</option>
          {Array.isArray(categories) && categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      <Card>
        <Table columns={columns} data={designs} loading={loading} emptyMessage="No designs found." />
        <Pagination
          page={page}
          totalPages={totalPages}
          total={total}
          limit={limit}
          onPageChange={setPage}
          onLimitChange={(newLimit) => { setLimit(newLimit); setPage(1); }}
          itemLabel="designs"
        />
      </Card>

      <Modal
        open={showForm}
        onClose={() => { setShowForm(false); setEditing(null); }}
        title={editing ? 'Edit Design' : 'Add New Design'}
        maxWidth="max-w-xl"
      >
        <DesignForm
          design={editing}
          categories={categories}
          onSuccess={() => { setShowForm(false); setEditing(null); fetchDesigns(); }}
        />
      </Modal>
    </div>
  );
}

function DesignForm({ design, categories, onSuccess }) {
  const [subcategories, setSubcategories] = useState([]);
  const [imageFile, setImageFile] = useState(null);

  const { register, handleSubmit, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: design ? {
      name: design.name,
      sku: design.sku,
      categoryId: design.categoryId,
      subcategoryId: design.subcategoryId || '',
      stitchingPrice: design.stitchingPrice,
      estimatedDays: design.estimatedDays,
      description: design.description || '',
    } : {},
  });

  const watchCat = watch('categoryId');
  useEffect(() => {
    if (watchCat && Array.isArray(categories)) {
      const found = categories.find(c => c.id === watchCat);
      const subs = found?.subcategories || [];
      setSubcategories(subs);
    } else {
      setSubcategories([]);
    }
  }, [watchCat, categories]);

  const onSubmit = async (data) => {
    try {
      const fd = new FormData();
      Object.entries(data).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
          fd.append(k, v);
        }
      });
      if (imageFile) fd.append('images', imageFile);
      const config = { headers: { 'Content-Type': 'multipart/form-data' } };
      if (design) {
        await apiClient.patch(`/designs/${design.id}`, fd, config);
        toast.success('Design updated!');
      } else {
        await apiClient.post('/designs', fd, config);
        toast.success('Design created!');
      }
      onSuccess();
    } catch (err) {
      const errorMsg =
        err.response?.data?.errors?.[0]?.message ||
        err.response?.data?.message ||
        'Failed to save design';
      toast.error(errorMsg);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <Input label="Design Name" placeholder="Royal Anarkali" error={errors.name?.message} {...register('name')} />
        <Input label="SKU" placeholder="SUIT-001" error={errors.sku?.message} {...register('sku')} />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Category *</label>
        <select className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50" {...register('categoryId')}>
          <option value="">Select Category...</option>
          {Array.isArray(categories) && categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        {errors.categoryId && <span className="text-xs text-red-400">{errors.categoryId.message}</span>}
      </div>

      {subcategories.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Subcategory</label>
          <select className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50" {...register('subcategoryId')}>
            <option value="">Select Subcategory (or leave for default)...</option>
            {subcategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Input label="Stitching Price (₹)" type="number" step="0.01" placeholder="1500" error={errors.stitchingPrice?.message} {...register('stitchingPrice')} />
        <Input label="Est. Days" type="number" placeholder="5" error={errors.estimatedDays?.message} {...register('estimatedDays')} />
      </div>

      <Textarea label="Description" placeholder="Brief description of this design..." rows={3} {...register('description')} />

      <div
        onClick={() => document.getElementById('design-image').click()}
        className="border-2 border-dashed border-slate-700/60 hover:border-amber-500/40 rounded-xl p-4 text-center cursor-pointer transition-colors"
      >
        {imageFile ? (
          <div className="text-emerald-400 text-sm">{imageFile.name}</div>
        ) : (
          <div className="text-slate-500 text-sm">Click to upload design image</div>
        )}
      </div>
      <input id="design-image" type="file" accept="image/*" className="hidden" onChange={e => setImageFile(e.target.files[0])} />

      <Button type="submit" className="w-full" loading={isSubmitting}>
        {design ? 'Update Design' : 'Create Design'}
      </Button>
    </form>
  );
}
