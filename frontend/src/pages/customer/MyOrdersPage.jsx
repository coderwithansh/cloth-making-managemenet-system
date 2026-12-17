import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/axiosClient';
import { Card, Button, Spinner, StatusPill, EmptyState, Badge, Modal, Input, Select, Textarea } from '../../components/ui';
import { Scissors, Search, Filter, ExternalLink, CreditCard, Truck, Store, Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

const ORDER_STATUSES = ['PENDING','CONFIRMED','CUTTING','IN_STITCHING','FINISHING','QUALITY_CHECK','READY_FOR_DELIVERY','DELIVERED','CANCELLED'];

const statusColors = {
  PENDING: 'border-amber-500/20 bg-amber-500/5',
  CONFIRMED: 'border-blue-500/20 bg-blue-500/5',
  CUTTING: 'border-purple-500/20 bg-purple-500/5',
  IN_STITCHING: 'border-orange-500/20 bg-orange-500/5',
  FINISHING: 'border-teal-500/20 bg-teal-500/5',
  QUALITY_CHECK: 'border-pink-500/20 bg-pink-500/5',
  READY_FOR_DELIVERY: 'border-emerald-500/30 bg-emerald-500/8',
  DELIVERED: 'border-emerald-500/20 bg-emerald-500/5',
  CANCELLED: 'border-red-500/20 bg-red-500/5',
};

function TimelineBar({ status }) {
  const steps = ['PENDING','CONFIRMED','CUTTING','IN_STITCHING','FINISHING','QUALITY_CHECK','READY_FOR_DELIVERY','DELIVERED'];
  const idx = steps.indexOf(status);
  return (
    <div className="flex items-center gap-1 overflow-x-auto pb-1">
      {steps.map((s, i) => (
        <React.Fragment key={s}>
          <div className={`flex flex-col items-center gap-1 shrink-0 ${i <= idx ? 'opacity-100' : 'opacity-30'}`}>
            <div className={`w-3 h-3 rounded-full border-2 ${i < idx ? 'bg-amber-400 border-amber-400' : i === idx ? 'bg-amber-400 border-amber-400 ring-2 ring-amber-400/30' : 'border-slate-600'}`} />
            <span className="text-[9px] text-slate-500 whitespace-nowrap capitalize">{s.replace(/_/g,' ').toLowerCase()}</span>
          </div>
          {i < steps.length - 1 && (
            <div className={`flex-1 h-0.5 mb-4 min-w-3 ${i < idx ? 'bg-amber-400' : 'bg-slate-700'}`} />
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export default function MyOrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [downloadingInvoice, setDownloadingInvoice] = useState(false);

  const downloadInvoice = async (orderId, orderNumber) => {
    try {
      setDownloadingInvoice(true);
      toast.loading('Preparing invoice PDF...', { id: 'cust-inv' });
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
      toast.success('Invoice downloaded successfully!', { id: 'cust-inv' });
    } catch (err) {
      console.error('Download invoice failed:', err);
      toast.error('Failed to download invoice PDF', { id: 'cust-inv' });
    } finally {
      setDownloadingInvoice(false);
    }
  };

  const downloadCuttingSlip = async (orderId, orderNumber) => {
    try {
      toast.loading('Preparing measurement slip...', { id: 'cust-cut' });
      const response = await apiClient.get(`/orders/${orderId}/cutting-slip/pdf`, {
        responseType: 'blob',
      });
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `Measurement-Slip-${orderNumber || orderId}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Measurement slip downloaded!', { id: 'cust-cut' });
    } catch (err) {
      toast.error('Failed to download measurement slip', { id: 'cust-cut' });
    }
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      const { data } = await apiClient.get(`/orders/my?${params}`);
      setOrders(data.data?.orders || []);
    } catch {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchOrders(); }, [statusFilter]);

  const filtered = orders.filter(o =>
    !search || o.orderNumber?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">My Orders</h1>
          <p className="text-slate-400 text-sm mt-1">Track your custom garment orders</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search order number..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">All Statuses</option>
          {ORDER_STATUSES.map(s => <option key={s} value={s}>{s.replace(/_/g,' ')}</option>)}
        </select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Scissors}
          title="No orders found"
          description="Place your first order from the catalog."
        />
      ) : (
        <div className="space-y-4">
          {filtered.map(order => (
            <Card
              key={order.id}
              className={`p-5 border ${statusColors[order.status] || ''} cursor-pointer hover:border-slate-600 transition-all`}
              onClick={() => setSelected(order)}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="font-semibold text-slate-100">{order.orderNumber}</div>
                    <div className="text-xs text-slate-500">
                      {new Date(order.createdAt).toLocaleDateString('en-IN', { day:'numeric', month:'short', year:'numeric' })}
                      {' · '}{order.items?.length || 0} item(s)
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <div className="font-bold text-amber-300">₹{Number(order.totalAmount).toLocaleString()}</div>
                    <div className="text-xs text-slate-500">Balance: ₹{Number(order.balanceDue || 0).toLocaleString()}</div>
                  </div>
                  <StatusPill status={order.status} />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      downloadInvoice(order.id, order.orderNumber);
                    }}
                    className="flex items-center gap-1.5 text-xs text-amber-400 hover:text-amber-300 font-medium px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all ml-1"
                    title="Download Invoice PDF"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Invoice</span>
                  </button>
                </div>
              </div>
              {order.status !== 'CANCELLED' && order.status !== 'DELIVERED' && (
                <TimelineBar status={order.status} />
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Order Detail Modal */}
      <Modal open={!!selected} onClose={() => setSelected(null)} title={`Order ${selected?.orderNumber}`} maxWidth="max-w-2xl">
        {selected && (
          <OrderDetail
            order={selected}
            onPay={() => { setSelected(null); navigate('/payments'); }}
            onDownloadInvoice={downloadInvoice}
            onDownloadCuttingSlip={downloadCuttingSlip}
            downloadingInvoice={downloadingInvoice}
          />
        )}
      </Modal>
    </div>
  );
}

function OrderDetail({ order, onPay, onDownloadInvoice, onDownloadCuttingSlip, downloadingInvoice }) {
  const balance = Number(order.balanceDue || 0);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <div className="text-slate-500 text-xs mb-1">Status</div>
          <StatusPill status={order.status} />
        </div>
        <div>
          <div className="text-slate-500 text-xs mb-1">Total Amount</div>
          <div className="text-amber-300 font-bold">₹{Number(order.totalAmount).toLocaleString()}</div>
        </div>
        <div>
          <div className="text-slate-500 text-xs mb-1">Amount Paid</div>
          <div className="text-emerald-400 font-semibold">₹{Number(order.amountPaid || order.verifiedAmountPaid || 0).toLocaleString()}</div>
        </div>
        <div>
          <div className="text-slate-500 text-xs mb-1">Balance Due</div>
          <div className={`font-semibold ${balance > 0 ? 'text-red-400' : 'text-emerald-400'}`}>
            ₹{balance.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Official Invoice & Measurement Slip Banner */}
      <div className="p-4 rounded-xl bg-slate-900/80 border border-amber-500/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-semibold text-amber-300 uppercase tracking-wider">
              {order.invoice?.invoiceNumber ? `Invoice #${order.invoice.invoiceNumber}` : 'Boutique Documents'}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Official invoice & tailoring cutting measurement slip
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => onDownloadCuttingSlip && onDownloadCuttingSlip(order.id, order.orderNumber)}
            className="flex items-center gap-1.5 text-xs text-amber-300 border-amber-500/30 hover:bg-amber-500/10 whitespace-nowrap"
          >
            <Scissors className="w-3.5 h-3.5" /> Measurement Slip
          </Button>
          <Button
            size="sm"
            disabled={downloadingInvoice}
            onClick={() => onDownloadInvoice && onDownloadInvoice(order.id, order.orderNumber)}
            className="flex items-center gap-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-slate-950 font-semibold shadow-md whitespace-nowrap !text-xs"
          >
            <Download className="w-3.5 h-3.5" /> Invoice (PDF)
          </Button>
        </div>
      </div>

      {/* Delivery details */}
      <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-700/40 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          {order.deliveryMode === 'STORE_PICKUP' ? (
            <Store className="w-4 h-4 text-amber-400" />
          ) : (
            <Truck className="w-4 h-4 text-amber-400" />
          )}
          <span className="text-slate-300 font-medium">
            {order.deliveryMode === 'STORE_PICKUP' ? 'Store Pickup (Boutique Trial & Collection)' : 'Home Delivery'}
          </span>
        </div>
        {balance > 0 && order.status !== 'CANCELLED' && onPay && (
          <Button size="sm" onClick={onPay} className="flex items-center gap-1.5 !py-1 !text-xs">
            <CreditCard className="w-3.5 h-3.5" /> Pay Balance
          </Button>
        )}
      </div>

      {order.notes && (
        <div>
          <div className="text-slate-500 text-xs mb-1">Order Notes</div>
          <div className="text-slate-300 text-sm bg-slate-900/50 rounded-lg p-3">{order.notes}</div>
        </div>
      )}

      {order.items?.length > 0 && (
        <div>
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Order Items & Measurements</div>
          <div className="space-y-3">
            {order.items.map((item, idx) => {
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
                <div key={item.id} className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/40 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                        <span>#{idx + 1} {item.design?.name || item.customItemName || 'Custom Item'}</span>
                        <Badge color="slate" size="xs">Qty: {item.quantity}</Badge>
                      </div>
                      <div className="text-xs text-slate-400 mt-1 flex flex-wrap gap-x-3">
                        {item.design?.sku && (
                          <span className="font-mono text-amber-400/90 font-medium">SKU: {item.design.sku}</span>
                        )}
                        {item.designId && (
                          <span className="font-mono text-slate-500">ID: {item.designId.slice(0, 8)}</span>
                        )}
                        <span>Rate: ₹{Number(item.unitPrice || item.unitStitchingPrice || 0).toLocaleString()}</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-amber-300 font-bold text-sm">
                        ₹{Number(item.itemTotal || (item.unitPrice || item.unitStitchingPrice || 0) * item.quantity).toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {item.customInstructions && (
                    <div className="p-2 rounded-lg bg-amber-950/40 border border-amber-700/40 text-xs text-amber-200">
                      <span className="font-semibold text-amber-300">Custom Styling Note: </span>
                      {item.customInstructions}
                    </div>
                  )}

                  {/* Customer measurements breakdown */}
                  <div className="pt-2 border-t border-slate-800">
                    <div className="flex items-center justify-between mb-2">
                      <div className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                        <Scissors className="w-3.5 h-3.5 text-amber-400" />
                        <span>Captured Sizing ({profileName})</span>
                      </div>
                      <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-amber-500/10 text-amber-300 border border-amber-500/20 uppercase">
                        Unit: {unit}
                      </span>
                    </div>

                    {values.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                        {values.map((v, vIdx) => (
                          <div key={vIdx} className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-xs">
                            <div className="text-slate-400 text-[11px] truncate" title={v.label || v.fieldKey}>
                              {v.label || v.fieldKey}
                            </div>
                            <div className="font-mono font-bold text-slate-100 text-sm mt-0.5">
                              {v.value !== undefined ? `${v.value} ${unit === 'INCHES' ? '"' : unit.toLowerCase()}` : '—'}
                            </div>
                            {v.notes && (
                              <div className="text-[10px] text-slate-500 truncate mt-0.5" title={v.notes}>
                                {v.notes}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-slate-500 italic p-2 bg-slate-950/40 rounded-lg">
                        Standard bodice sizing recorded.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {order.status !== 'CANCELLED' && (
        <div>
          <div className="text-slate-400 text-xs font-semibold uppercase tracking-wider mb-3">Order Progress</div>
          <TimelineBar status={order.status} />
        </div>
      )}
    </div>
  );
}
