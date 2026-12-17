import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../api/axiosClient';
import { Card, Button, Spinner, EmptyState, Badge, Modal } from '../components/ui';
import { Scissors, Search, ShoppingCart, ChevronDown, Star, Info, ArrowLeft, LayoutDashboard } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { useNavigate, Link } from 'react-router-dom';
import AppShell from '../components/layout/AppShell';

export default function CatalogPage() {
  const { user, isAdmin } = useAuth();

  const content = <CatalogView user={user} isAdmin={isAdmin} />;

  if (user) {
    return <AppShell>{content}</AppShell>;
  }

  return content;
}

function CatalogView({ user, isAdmin }) {
  const navigate = useNavigate();
  const { addToCart, openCart, cartCount, cartSubtotal } = useCart();
  const [designs, setDesigns] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [selected, setSelected] = useState(null);
  const LIMIT = 12;

  const fetchDesigns = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: String(LIMIT), page: String(page) });
      if (search.trim()) params.set('search', search.trim());
      if (categoryId) params.set('categoryId', categoryId);

      const { data } = await apiClient.get(`/designs?${params.toString()}`);
      const list = data.data?.designs || [];
      const totalCount = data.data?.pagination?.total ?? list.length;
      setDesigns(list);
      setTotal(totalCount);
    } catch {
      toast.error('Failed to load catalog');
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, page]);

  useEffect(() => {
    apiClient
      .get('/categories')
      .then(r => {
        const list = r.data?.data?.categories || (Array.isArray(r.data?.data) ? r.data.data : []);
        setCategories(list);
      })
      .catch(() => setCategories([]));
  }, []);

  useEffect(() => {
    fetchDesigns();
  }, [fetchDesigns]);

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className={`min-h-screen bg-slate-900 ${!user ? 'text-slate-100' : ''}`}>
      {/* Top bar for public visitors */}
      {!user && (
        <nav className="fixed top-0 inset-x-0 z-50 border-b border-slate-800/60 bg-slate-950/80 backdrop-blur-md">
          <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
            <Link to="/" className="flex items-center gap-3 text-amber-100 font-serif font-bold text-lg">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center shadow-md shadow-amber-500/20">
                <Scissors className="w-4 h-4 text-slate-950" />
              </div>
              TSMS Boutique
            </Link>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={openCart}
                className="relative flex items-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4 text-amber-400" />
                <span>Cart</span>
                {cartCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Button>
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>Sign In</Button>
              <Button size="sm" onClick={() => navigate('/register')}>Register</Button>
            </div>
          </div>
        </nav>
      )}

      <div className={`p-6 max-w-7xl mx-auto ${!user ? 'pt-24' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-serif font-bold text-slate-100">Design Catalog</h1>
            <p className="text-slate-400 text-sm mt-1">
              Browse {total} handcrafted designs tailored by master artisans
            </p>
          </div>
          {user && (
            <div className="flex items-center gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={openCart}
                className="relative flex items-center gap-1.5"
              >
                <ShoppingCart className="w-4 h-4 text-amber-400" />
                <span>Cart</span>
                {cartCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-black flex items-center justify-center">
                    {cartCount}
                  </span>
                )}
              </Button>
              <Button variant="secondary" size="sm" onClick={() => navigate(isAdmin ? '/admin' : '/dashboard')}>
                <ArrowLeft className="w-4 h-4" /> Back to {isAdmin ? 'Admin' : 'Dashboard'}
              </Button>
            </div>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-3 mb-7">
          <div className="relative flex-1 max-w-sm">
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
            {Array.isArray(categories) && categories.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        {/* Grid */}
        {loading ? (
          <div className="flex justify-center py-24"><Spinner size="lg" /></div>
        ) : designs.length === 0 ? (
          <EmptyState icon={Scissors} title="No designs found" description="Try different filters or search terms." />
        ) : (
          <>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {designs.map(d => (
                <DesignCard
                  key={d.id}
                  design={d}
                  onView={() => setSelected(d)}
                  onAdd={() => addToCart(d)}
                />
              ))}
            </div>
            {totalPages > 1 && (
              <div className="flex justify-center items-center gap-2 mt-10">
                <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage(p => p - 1)}>
                  Previous
                </Button>
                <span className="flex items-center px-4 text-sm text-slate-400">
                  Page {page} of {totalPages}
                </span>
                <Button variant="secondary" size="sm" disabled={page === totalPages} onClick={() => setPage(p => p + 1)}>
                  Next
                </Button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Design Detail Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={selected?.name || ''} maxWidth="max-w-xl">
        {selected && (
          <div className="space-y-5">
            <div className="rounded-xl overflow-hidden bg-slate-900/50 h-56 flex items-center justify-center">
              {getImageUrl(selected.images) ? (
                <img src={getImageUrl(selected.images)} alt={selected.name} className="w-full h-full object-cover" />
              ) : (
                <Scissors className="w-14 h-14 text-slate-600" />
              )}
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Category</div>
                <div className="text-slate-200">{selected.category?.name || '—'}</div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Subcategory</div>
                <div className="text-slate-200">{selected.subcategory?.name || '—'}</div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Stitching Price</div>
                <div className="text-amber-300 font-bold text-lg">₹{Number(selected.stitchingPrice || 0).toLocaleString()}</div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Turnaround Time</div>
                <div className="text-slate-200">{selected.estimatedDays || 3} days</div>
              </div>
            </div>
            {selected.description && (
              <div>
                <div className="text-slate-500 text-xs mb-1">Description</div>
                <p className="text-slate-300 text-sm leading-relaxed">{selected.description}</p>
              </div>
            )}
            <Button
              className="w-full flex items-center justify-center gap-2"
              size="lg"
              onClick={() => {
                addToCart(selected);
                setSelected(null);
                openCart();
              }}
            >
              <ShoppingCart className="w-4 h-4" /> Add to Order & Checkout &rarr;
            </Button>
          </div>
        )}
      </Modal>

      {/* Floating Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-6 right-6 z-40">
          <button
            onClick={openCart}
            className="bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-bold px-5 py-3.5 rounded-2xl shadow-xl shadow-amber-500/30 flex items-center gap-3 hover:from-amber-400 hover:to-amber-300 hover:scale-105 active:scale-95 transition-all duration-200"
          >
            <ShoppingCart className="w-5 h-5 stroke-[2.5]" />
            <span>Order Cart ({cartCount})</span>
            <span className="bg-slate-950/20 px-2.5 py-1 rounded-lg text-xs font-black">
              ₹{cartSubtotal.toLocaleString()}
            </span>
          </button>
        </div>
      )}
    </div>
  );
}

function getImageUrl(images) {
  if (!images || !images.length) return null;
  const first = images[0];
  const url = typeof first === 'string' ? first : first?.imageUrl;
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return url.startsWith('/') ? `http://localhost:5001${url}` : `http://localhost:5001/${url}`;
}

function DesignCard({ design, onView, onAdd }) {
  const imageUrl = getImageUrl(design.images);

  return (
    <div className="rounded-2xl bg-slate-800/50 border border-slate-700/50 hover:border-amber-500/30 hover:-translate-y-1 transition-all duration-300 overflow-hidden group">
      <div className="h-44 relative overflow-hidden bg-gradient-to-br from-slate-700 to-slate-800">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={design.name}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Scissors className="w-8 h-8 text-slate-600" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-900/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-center pb-3">
          <button
            onClick={onView}
            className="bg-slate-800/90 text-slate-200 text-xs font-medium px-3 py-1.5 rounded-lg border border-slate-700/60 hover:border-amber-500/40 transition-colors"
          >
            View Details
          </button>
        </div>
        <div className="absolute top-2 right-2">
          <span className="text-xs bg-slate-900/80 text-slate-300 px-2 py-0.5 rounded-full border border-slate-700/40">
            SKU: {design.sku}
          </span>
        </div>
      </div>
      <div className="p-4">
        <div className="text-xs text-amber-400 font-semibold mb-1">
          {design.subcategory?.name || design.category?.name || 'Bespoke'}
        </div>
        <h3 className="font-semibold text-slate-100 text-sm truncate mb-1">{design.name}</h3>
        <div className="flex items-center justify-between mt-3">
          <div className="text-amber-300 font-bold">
            ₹{Number(design.stitchingPrice || 0).toLocaleString()}
          </div>
          <button
            onClick={onAdd}
            className="text-xs bg-amber-500/10 border border-amber-500/30 text-amber-300 hover:bg-amber-500/20 px-3 py-1.5 rounded-lg transition-colors font-medium"
          >
            + Order
          </button>
        </div>
      </div>
    </div>
  );
}
