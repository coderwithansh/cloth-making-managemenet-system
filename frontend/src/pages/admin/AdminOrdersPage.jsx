import React, { useState, useEffect, useCallback } from 'react';
import apiClient, { resolveMediaUrl } from '../../api/axiosClient';
import { Card, Button, Spinner, EmptyState, StatusPill, Modal, Badge, Table, Pagination } from '../../components/ui';
import { ShoppingBag, Search, ChevronRight, ArrowRight, Download, FileText, Scissors, CreditCard, CheckCircle, XCircle, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

const ORDER_STATUSES = ['PENDING','CONFIRMED','CUTTING','IN_STITCHING','FINISHING','QUALITY_CHECK','READY_FOR_DELIVERY','DELIVERED','CANCELLED'];

const NEXT_STATUS = {
  PENDING: 'CONFIRMED',
  CONFIRMED: 'CUTTING',
  CUTTING: 'IN_STITCHING',
  IN_STITCHING: 'FINISHING',
  FINISHING: 'QUALITY_CHECK',
  QUALITY_CHECK: 'READY_FOR_DELIVERY',
  READY_FOR_DELIVERY: 'DELIVERED',
};

const STATUS_COLORS = {
  PENDING: 'border-amber-500/30 bg-amber-500/5',
  CONFIRMED: 'border-blue-500/30 bg-blue-500/5',
  CUTTING: 'border-purple-500/30 bg-purple-500/5',
  IN_STITCHING: 'border-orange-500/30 bg-orange-500/5',
  FINISHING: 'border-teal-500/30 bg-teal-500/5',
  QUALITY_CHECK: 'border-pink-500/30 bg-pink-500/5',
  READY_FOR_DELIVERY: 'border-emerald-500/30 bg-emerald-500/8',
  DELIVERED: 'border-slate-700/40 bg-slate-700/10',
  CANCELLED: 'border-red-500/20 bg-red-500/5',
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [view, setView] = useState('kanban'); // 'kanban' | 'table'
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [rejReason, setRejReason] = useState('');
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [cashAmount, setCashAmount] = useState('');
  const [cashNotes, setCashNotes] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (statusFilter) params.set('status', statusFilter);
      if (search) params.set('search', search);
      const { data } = await apiClient.get(`/orders?${params}`);
      const list = data.data?.orders || [];
      setOrders(list);
      const pag = data.data?.pagination;
      setTotal(pag?.total ?? list.length);
      setTotalPages(pag?.totalPages ?? 1);
    } catch { toast.error('Failed to load orders'); }
    finally { setLoading(false); }
  }, [statusFilter, search, page, limit]);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  const refreshSelectedOrder = async (orderId) => {
    try {
      const { data } = await apiClient.get(`/orders/${orderId}`);
      if (data?.data?.order) setSelected(data.data.order);
    } catch { /* ignore */ }
  };

  const approvePayment = async (paymentId) => {
    setPaymentProcessing(true);
    try {
      await apiClient.patch(`/payments/${paymentId}/approve`);
      toast.success('Payment approved & order balance updated!');
      setSelectedPayment(null);
      if (selected?.id) await refreshSelectedOrder(selected.id);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve payment');
    } finally {
      setPaymentProcessing(false);
    }
  };

  const rejectPayment = async (paymentId) => {
    if (!rejReason.trim() || rejReason.trim().length < 3) {
      return toast.error('Provide a rejection reason (min 3 characters)');
    }
    setPaymentProcessing(true);
    try {
      await apiClient.patch(`/payments/${paymentId}/reject`, { rejectionReason: rejReason.trim() });
      toast.success('Payment rejected');
      setSelectedPayment(null);
      setRejReason('');
      if (selected?.id) await refreshSelectedOrder(selected.id);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject payment');
    } finally {
      setPaymentProcessing(false);
    }
  };

  const openCashModal = (order) => {
    const bal = Number(order?.remainingBalance ?? order?.balanceDue ?? 0);
    setCashAmount(bal > 0 ? String(bal) : '');
    setCashNotes('Counter cash payment received at boutique');
    setCashModalOpen(true);
  };

  const recordCashPayment = async (e) => {
    e.preventDefault();
    const amt = Number(cashAmount);
    if (!amt || amt <= 0) return toast.error('Enter a valid cash amount');
    setPaymentProcessing(true);
    try {
      await apiClient.post('/payments/cash', {
        orderId: selected.id,
        amount: amt,
        notes: cashNotes.trim() || undefined,
      });
      toast.success(`Cash payment of ₹${amt.toLocaleString()} recorded & order updated!`);
      setCashModalOpen(false);
      setCashAmount('');
      setCashNotes('');
      await refreshSelectedOrder(selected.id);
      fetchOrders();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record cash payment');
    } finally {
      setPaymentProcessing(false);
    }
  };

  const advanceStatus = async (order) => {
    const next = NEXT_STATUS[order.status];
    if (!next) return;
    try {
      await apiClient.patch(`/orders/${order.id}/status`, { status: next });
      toast.success(`Order moved to ${next.replace(/_/g, ' ')}`);
      fetchOrders();
      setSelected(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update status');
    }
  };

  const cancelOrder = async (order) => {
    if (!confirm('Cancel this order?')) return;
    try {
      await apiClient.patch(`/orders/${order.id}/status`, { status: 'CANCELLED' });
      toast.success('Order cancelled');
      fetchOrders();
      setSelected(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed');
    }
  };

  const downloadInvoice = async (orderId, orderNumber) => {
    try {
      toast.loading('Downloading invoice...', { id: 'admin-inv' });
      const response = await apiClient.get(`/invoices/order/${orderId}/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Invoice-${orderNumber || orderId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Invoice downloaded', { id: 'admin-inv' });
    } catch (err) {
      toast.error('Failed to download invoice', { id: 'admin-inv' });
    }
  };

  const downloadCuttingSlip = async (orderId, orderNumber) => {
    try {
      toast.loading('Downloading cutting & measurement slip...', { id: 'admin-cut' });
      const response = await apiClient.get(`/orders/${orderId}/cutting-slip/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Cutting-Slip-${orderNumber || orderId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Cutting slip downloaded!', { id: 'admin-cut' });
    } catch (err) {
      toast.error('Failed to download cutting slip', { id: 'admin-cut' });
    }
  };

  // Kanban columns
  const kanbanCols = ['PENDING','CONFIRMED','CUTTING','IN_STITCHING','FINISHING','QUALITY_CHECK','READY_FOR_DELIVERY'];

  const tableColumns = [
    {
      header: 'Order # & Customer',
      render: o => {
        const custName = o.customer?.name || `${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim() || o.customer?.email || '—';
        return (
          <div>
            <div className="font-mono text-xs font-bold text-amber-300">{o.orderNumber}</div>
            <div className="text-xs font-medium text-slate-200 mt-0.5">👤 {custName}</div>
            {o.customer?.phone && <div className="text-[11px] text-slate-500">{o.customer.phone}</div>}
          </div>
        );
      }
    },
    { header: 'Amount', render: o => <span className="text-amber-300 font-semibold">₹{Number(o.totalAmount).toLocaleString()}</span> },
    { header: 'Balance', render: o => <span className="text-red-400">₹{Number(o.balanceDue || 0).toLocaleString()}</span> },
    { header: 'Status', render: o => <StatusPill status={o.status} /> },
    { header: 'Date', render: o => new Date(o.createdAt).toLocaleDateString() },
    {
      header: 'Actions',
      render: o => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="ghost" onClick={() => setSelected(o)}>View</Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => downloadCuttingSlip(o.id, o.orderNumber)}
            className="text-emerald-400 hover:text-emerald-300 !p-1.5"
            title="Download Cutting & Measurement Slip (PDF)"
          >
            <Scissors className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => downloadInvoice(o.id, o.orderNumber)}
            className="text-amber-400 hover:text-amber-300 !p-1.5"
            title="Download Invoice PDF"
          >
            <Download className="w-3.5 h-3.5" />
          </Button>
        </div>
      )
    },
  ];

  return (
    <div className="p-6 max-w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Orders</h1>
          <p className="text-slate-400 text-sm mt-1">{total} order(s) total</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-slate-700/60 overflow-hidden">
            <button
              onClick={() => setView('kanban')}
              className={`px-3 py-2 text-xs font-medium transition-colors ${view === 'kanban' ? 'bg-amber-500/15 text-amber-300' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Kanban
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-3 py-2 text-xs font-medium transition-colors ${view === 'table' ? 'bg-amber-500/15 text-amber-300' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Table
            </button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search order / customer..."
            value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
          className="px-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : view === 'kanban' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4 min-w-max">
              {kanbanCols.map(col => {
                const colOrders = orders.filter(o => o.status === col);
                return (
                  <div key={col} className="w-64 flex flex-col gap-3">
                    <div className="flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">{col.replace(/_/g,' ')}</span>
                      <Badge color="slate" size="xs">{colOrders.length}</Badge>
                    </div>
                    <div className="space-y-3">
                      {colOrders.map(o => (
                        <div
                          key={o.id}
                          onClick={() => setSelected(o)}
                          className={`p-4 rounded-xl border cursor-pointer hover:border-slate-600 transition-all ${STATUS_COLORS[col]}`}
                        >
                          <div className="flex items-center justify-between gap-1 mb-1.5">
                            <span className="font-mono text-xs font-bold text-amber-300">{o.orderNumber}</span>
                            <span className="text-[11px] font-semibold text-slate-300 bg-slate-800/80 px-2 py-0.5 rounded border border-slate-700/50 truncate max-w-[110px]">
                              {o.customer?.name || `${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim() || 'Customer'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-300 mb-1 truncate font-medium">
                            👤 {o.customer?.name || `${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim() || o.customer?.email}
                          </div>
                          <div className="flex items-center justify-between text-xs text-slate-500 mt-2">
                            <span>{o.items?.length || 0} item(s)</span>
                            <span className="text-amber-300 font-semibold text-sm">₹{Number(o.totalAmount).toLocaleString()}</span>
                          </div>
                        </div>
                      ))}
                      {colOrders.length === 0 && (
                        <div className="text-center py-6 text-slate-600 text-xs border border-dashed border-slate-700/40 rounded-xl">
                          No orders
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <Card>
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              limit={limit}
              onPageChange={setPage}
              onLimitChange={(newLimit) => { setLimit(newLimit); setPage(1); }}
              itemLabel="orders"
            />
          </Card>
        </div>
      ) : (
        <Card>
          <Table columns={tableColumns} data={orders} loading={false} />
          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            onLimitChange={(newLimit) => { setLimit(newLimit); setPage(1); }}
            itemLabel="orders"
          />
        </Card>
      )}

      {/* Order Detail */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Order ${selected?.orderNumber}`} maxWidth="max-w-2xl">
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <div className="text-slate-500 text-xs mb-1">Customer</div>
                <div className="text-slate-200 font-medium">
                  {selected.customer?.name || `${selected.customer?.firstName || ''} ${selected.customer?.lastName || ''}`.trim() || selected.customer?.email}
                </div>
                {selected.customer?.phone && <div className="text-xs text-slate-400 mt-0.5">{selected.customer.phone}</div>}
                {selected.customer?.email && <div className="text-xs text-slate-500">{selected.customer.email}</div>}
              </div>
              <div><div className="text-slate-500 text-xs mb-1">Status</div><StatusPill status={selected.status} /></div>
              <div><div className="text-slate-500 text-xs mb-1">Total Amount</div><div className="text-amber-300 font-bold">₹{Number(selected.totalAmount).toLocaleString()}</div></div>
              <div><div className="text-slate-500 text-xs mb-1">Balance Due</div><div className="text-red-400 font-semibold">₹{Number(selected.balanceDue || 0).toLocaleString()}</div></div>
            </div>

            {/* Cutting Workshop Banner */}
            {['CONFIRMED','CUTTING','IN_STITCHING','FINISHING','QUALITY_CHECK','READY_FOR_DELIVERY'].includes(selected.status) && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5 text-amber-300">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center shrink-0">
                    <Scissors className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-100">
                      {selected.status === 'CUTTING'
                        ? '✂️ Order is in Cutting Workshop'
                        : selected.status === 'IN_STITCHING'
                        ? '🧵 Order is in Stitching Pipeline'
                        : selected.status === 'CONFIRMED'
                        ? '✅ Confirmed — Ready for Fabric Cutting'
                        : '✂️ Workshop Measurements Active'}
                    </div>
                    <div className="text-slate-400 text-[11px] mt-0.5">
                      Verify body dimensions below before scissors touch the fabric.
                    </div>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => downloadCuttingSlip(selected.id, selected.orderNumber)}
                  className="flex items-center gap-1.5 !py-1.5 !text-xs text-amber-300 border-amber-500/30 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" /> Cutting Slip (PDF)
                </Button>
              </div>
            )}

            {selected.items?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">
                  Items & Customer Measurements
                </div>
                <div className="space-y-3">
                  {selected.items.map((item, idx) => {
                    const snapshot =
                      typeof item.measurementSnapshot === 'string'
                        ? JSON.parse(item.measurementSnapshot)
                        : item.measurementSnapshot;

                    const unit = snapshot?.unit || 'INCHES';
                    const profileName =
                      snapshot?.profileName ||
                      snapshot?.templateName ||
                      (snapshot?.source === 'SAVED_PROFILE' ? 'Saved Profile' : 'Custom Measurements');

                    const values = Array.isArray(snapshot?.values)
                      ? snapshot.values
                      : snapshot?.values && typeof snapshot.values === 'object'
                      ? Object.entries(snapshot.values).map(([k, v]) => ({
                          label: k.replace(/_/g, ' ').toUpperCase(),
                          value: v,
                        }))
                      : [];

                    return (
                      <div
                        key={item.id}
                        className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/50 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-3 text-sm">
                          <div>
                            <div className="text-slate-100 font-semibold flex items-center gap-2">
                              <span>#{idx + 1} {item.design?.name || item.customItemName || 'Custom Design'}</span>
                              <Badge color="slate" size="xs">Qty: {item.quantity}</Badge>
                            </div>
                            <div className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                              {item.design?.sku && (
                                <span className="font-mono text-amber-400 font-medium">
                                  SKU: {item.design.sku}
                                </span>
                              )}
                              {item.designId && (
                                <span className="font-mono text-slate-500">
                                  ID: {item.designId.slice(0, 8)}
                                </span>
                              )}
                              <span>Rate: ₹{Number(item.unitPrice || 0).toLocaleString()}</span>
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-amber-300 font-bold text-sm">
                              ₹{Number(item.itemTotal || item.unitPrice * item.quantity).toLocaleString()}
                            </div>
                          </div>
                        </div>

                        {item.customInstructions && (
                          <div className="p-2.5 rounded-lg bg-amber-950/40 border border-amber-600/30 text-xs text-amber-200">
                            <span className="font-bold text-amber-300">✂️ Cutting / Styling Note: </span>
                            {item.customInstructions}
                          </div>
                        )}

                        {/* Measurements Grid */}
                        <div className="pt-2 border-t border-slate-800">
                          <div className="flex items-center justify-between mb-2">
                            <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                              <Scissors className="w-3.5 h-3.5 text-amber-400" />
                              <span>Tailoring Measurements ({profileName})</span>
                            </div>
                            <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 uppercase">
                              Unit: {unit}
                            </span>
                          </div>

                          {values.length > 0 ? (
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                              {values.map((v, vIdx) => (
                                <div
                                  key={vIdx}
                                  className="p-2 rounded-lg bg-slate-950/80 border border-slate-800/80 text-xs"
                                >
                                  <div
                                    className="text-slate-400 text-[11px] truncate"
                                    title={v.label || v.fieldKey}
                                  >
                                    {v.label || v.fieldKey}
                                  </div>
                                  <div className="font-mono font-bold text-slate-100 text-sm mt-0.5">
                                    {v.value !== undefined
                                      ? `${v.value} ${unit === 'INCHES' ? '"' : unit.toLowerCase()}`
                                      : '—'}
                                  </div>
                                  {v.notes && (
                                    <div
                                      className="text-[10px] text-slate-500 truncate mt-0.5"
                                      title={v.notes}
                                    >
                                      {v.notes}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="text-xs text-slate-500 italic p-2 bg-slate-950/40 rounded-lg">
                              Standard sizing or no individual measurement dimensions captured.
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Payment Transactions & Verification */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                  <span>Payments & Verification</span>
                </div>
                {Number(selected.remainingBalance ?? selected.balanceDue ?? 0) > 0 &&
                  selected.status !== 'CANCELLED' && (
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => openCashModal(selected)}
                      className="flex items-center gap-1.5 !py-1 !text-xs"
                    >
                      <CreditCard className="w-3.5 h-3.5" /> Record Shop / Cash Payment
                    </Button>
                  )}
              </div>

              {selected.paymentTransactions?.length > 0 ? (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {selected.paymentTransactions.map((pt) => {
                    const isPending = pt.status === 'PENDING_VERIFICATION' || pt.status === 'UNDER_REVIEW';
                    const txnRef = pt.verification?.upiTransactionId || pt.referenceNumber || pt.transactionNumber;
                    return (
                      <div
                        key={pt.id}
                        onClick={() => setSelectedPayment(pt)}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-xl bg-slate-900/60 border border-slate-700/50 hover:border-amber-500/40 cursor-pointer transition-all"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-amber-300 font-bold text-sm">
                              ₹{Number(pt.amount).toLocaleString()}
                            </span>
                            <Badge color="slate" size="xs">{pt.paymentMethod}</Badge>
                            <StatusPill status={pt.status} />
                          </div>
                          <div className="text-xs text-slate-400 mt-1 font-mono">
                            TXN: {txnRef} · {new Date(pt.createdAt).toLocaleDateString('en-IN')}
                          </div>
                        </div>
                        <Button
                          size="sm"
                          variant={isPending ? 'primary' : 'secondary'}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedPayment(pt);
                          }}
                          className="flex items-center gap-1.5 !text-xs whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          {isPending ? 'Review & Approve' : 'View Details'}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-slate-900/40 border border-slate-800 text-xs text-slate-500">
                  No payments recorded yet. If customer pays at the shop counter, click &quot;Record Shop / Cash Payment&quot; above.
                </div>
              )}
            </div>

            <div className="sticky -bottom-5 -mx-6 px-6 py-3.5 bg-slate-800/95 backdrop-blur-sm border-t border-slate-700/60 flex gap-2 flex-wrap items-center justify-between z-10">
              <div className="flex gap-2 flex-wrap">
                <Button
                  onClick={() => downloadCuttingSlip(selected.id, selected.orderNumber)}
                  size="md"
                  variant="secondary"
                  className="flex items-center gap-1.5 text-amber-300 border-amber-500/30 hover:bg-amber-500/10"
                >
                  <Scissors className="w-4 h-4" /> Download Cutting Slip (PDF)
                </Button>
                <Button
                  onClick={() => downloadInvoice(selected.id, selected.orderNumber)}
                  size="md"
                  variant="secondary"
                  className="flex items-center gap-1.5 text-slate-300 border-slate-700 hover:bg-slate-800"
                >
                  <Download className="w-4 h-4" /> Download Invoice (PDF)
                </Button>
              </div>
              <div className="flex gap-2">
                {NEXT_STATUS[selected.status] && (
                  <Button onClick={() => advanceStatus(selected)} size="md" variant="success">
                    Advance to {NEXT_STATUS[selected.status]?.replace(/_/g, ' ')} <ArrowRight className="w-4 h-4" />
                  </Button>
                )}
                {!['CANCELLED','DELIVERED'].includes(selected.status) && (
                  <Button onClick={() => cancelOrder(selected)} size="md" variant="danger">
                    Cancel Order
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Payment Verification Modal inside Orders */}
      <Modal
        open={!!selectedPayment}
        onClose={() => {
          setSelectedPayment(null);
          setRejReason('');
        }}
        title="Payment Details & Status Verification"
        maxWidth="max-w-lg"
      >
        {selectedPayment && (
          <div className="space-y-4">
            {(selectedPayment.screenshotUrl || selectedPayment.verification?.screenshotUrl) && (
              <div className="rounded-xl overflow-hidden border border-slate-700/60 bg-slate-950/60">
                <img
                  src={resolveMediaUrl(selectedPayment.screenshotUrl || selectedPayment.verification?.screenshotUrl)}
                  alt="Payment proof"
                  className="w-full max-h-64 object-contain"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 text-sm p-3.5 rounded-xl bg-slate-900/60 border border-slate-800">
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Amount</div>
                <div className="text-amber-300 font-bold text-lg">
                  ₹{Number(selectedPayment.amount).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Status</div>
                <StatusPill status={selectedPayment.status} />
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Method</div>
                <div className="text-slate-200">{selectedPayment.paymentMethod}</div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-0.5">Date</div>
                <div className="text-slate-300 text-xs">
                  {new Date(selectedPayment.createdAt).toLocaleString('en-IN')}
                </div>
              </div>
              <div className="col-span-2">
                <div className="text-slate-500 text-xs mb-0.5">Transaction / UPI Ref ID</div>
                <div className="text-slate-200 font-mono text-xs">
                  {selectedPayment.verification?.upiTransactionId ||
                    selectedPayment.referenceNumber ||
                    selectedPayment.transactionNumber}
                </div>
              </div>
            </div>

            {(selectedPayment.status === 'PENDING_VERIFICATION' || selectedPayment.status === 'UNDER_REVIEW') && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <Button
                  variant="success"
                  className="w-full flex items-center justify-center gap-2"
                  onClick={() => approvePayment(selectedPayment.id)}
                  loading={paymentProcessing}
                >
                  <CheckCircle className="w-4 h-4" /> Approve Payment & Update Order Balance
                </Button>
                <div>
                  <textarea
                    value={rejReason}
                    onChange={(e) => setRejReason(e.target.value)}
                    placeholder="Rejection reason (required if rejecting)..."
                    rows={2}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-400/50"
                  />
                  <Button
                    variant="danger"
                    className="w-full mt-2 flex items-center justify-center gap-2"
                    onClick={() => rejectPayment(selectedPayment.id)}
                    loading={paymentProcessing}
                  >
                    <XCircle className="w-4 h-4" /> Reject Payment
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Record Shop / Counter Cash Payment Modal */}
      <Modal
        open={cashModalOpen}
        onClose={() => setCashModalOpen(false)}
        title={`Record Shop Cash Payment — ${selected?.orderNumber}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={recordCashPayment} className="space-y-4">
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs flex justify-between">
            <span className="text-slate-400">Remaining Balance Due:</span>
            <span className="text-amber-300 font-bold text-sm">
              ₹{Number(selected?.remainingBalance ?? selected?.balanceDue ?? 0).toLocaleString()}
            </span>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              Cash Amount Received (₹)
            </label>
            <input
              type="number"
              min="1"
              max={Number(selected?.remainingBalance ?? selected?.balanceDue ?? 0)}
              step="0.01"
              required
              value={cashAmount}
              onChange={(e) => setCashAmount(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              Counter Note (Optional)
            </label>
            <input
              type="text"
              value={cashNotes}
              onChange={(e) => setCashNotes(e.target.value)}
              placeholder="e.g. Advance paid in cash at shop"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="ghost" onClick={() => setCashModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="success" loading={paymentProcessing}>
              Confirm Cash Receipt
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
