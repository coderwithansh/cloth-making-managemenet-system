import React, { useState, useEffect, useCallback } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Button, Table, Modal, Badge, StatusPill, Pagination } from '../../components/ui';
import { FileText, Download, Eye, Search, IndianRupee, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function AdminInvoicesPage() {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(limit) });
      if (search.trim()) params.set('search', search.trim());
      const r = await apiClient.get(`/invoices?${params}`);
      const list = Array.isArray(r.data?.data)
        ? r.data.data
        : r.data?.data?.invoices || [];
      setInvoices(list);
      setTotal(r.data?.pagination?.total ?? list.length);
      setTotalPages(r.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [page, limit, search]);

  useEffect(() => {
    fetchInvoices();
  }, [fetchInvoices]);

  const downloadPDF = async (invoice) => {
    try {
      toast.loading('Downloading invoice PDF...', { id: 'inv-pdf' });
      const urlPath = invoice.orderId
        ? `/invoices/order/${invoice.orderId}/pdf`
        : `/invoices/${invoice.id}/pdf`;
      const res = await apiClient.get(urlPath, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${invoice.invoiceNumber || 'invoice'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Invoice downloaded', { id: 'inv-pdf' });
    } catch {
      toast.error('Failed to download invoice PDF', { id: 'inv-pdf' });
    }
  };

  // Summary totals
  const totalBilled = invoices.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
  const totalPaid = invoices.reduce((sum, i) => sum + Number(i.amountPaid || 0), 0);
  const totalPending = invoices.reduce((sum, i) => sum + Number(i.balanceDue || 0), 0);

  const columns = [
    {
      header: 'Invoice #',
      render: (i) => (
        <span className="font-mono text-xs font-bold text-amber-300">
          {i.invoiceNumber}
        </span>
      ),
    },
    {
      header: 'Order #',
      render: (i) => (
        <div className="space-y-0.5">
          <div className="font-mono text-xs text-slate-200">{i.order?.orderNumber || '—'}</div>
          {i.order?.status && <StatusPill status={i.order.status} />}
        </div>
      ),
    },
    {
      header: 'Customer',
      render: (i) => {
        const cust = i.order?.customer;
        const custName =
          cust?.name ||
          `${cust?.firstName || ''} ${cust?.lastName || ''}`.trim() ||
          cust?.email ||
          '—';
        return (
          <div>
            <div className="text-sm font-medium text-slate-200">{custName}</div>
            {(cust?.phone || cust?.email) && (
              <div className="text-xs text-slate-500">{cust.phone || cust.email}</div>
            )}
          </div>
        );
      },
    },
    {
      header: 'Total',
      render: (i) => (
        <span className="text-amber-300 font-bold">
          ₹{Number(i.totalAmount || 0).toLocaleString()}
        </span>
      ),
    },
    {
      header: 'Paid',
      render: (i) => (
        <span className="text-emerald-400 font-medium">
          ₹{Number(i.amountPaid || 0).toLocaleString()}
        </span>
      ),
    },
    {
      header: 'Balance',
      render: (i) => {
        const bal = Number(i.balanceDue || 0);
        return bal > 0 ? (
          <span className="text-red-400 font-semibold">₹{bal.toLocaleString()}</span>
        ) : (
          <Badge color="emerald" size="xs">Paid</Badge>
        );
      },
    },
    {
      header: 'Date',
      render: (i) => (
        <span className="text-xs text-slate-400">
          {new Date(i.invoiceDate || i.createdAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
        </span>
      ),
    },
    {
      header: 'Actions',
      render: (i) => (
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setSelected(i)}
            title="Preview Invoice"
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => downloadPDF(i)}
            className="text-amber-400 hover:text-amber-300"
            title="Download Invoice PDF"
          >
            <Download className="w-3.5 h-3.5" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Invoices</h1>
          <p className="text-slate-400 text-sm mt-1">
            {total} invoice(s) generated
          </p>
        </div>
        <div className="relative max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input
            placeholder="Search invoice #, order #, customer..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
          />
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 flex items-center justify-center text-amber-400">
            <FileText className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Billed</div>
            <div className="text-lg font-bold text-amber-300">₹{totalBilled.toLocaleString()}</div>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Total Collected</div>
            <div className="text-lg font-bold text-emerald-400">₹{totalPaid.toLocaleString()}</div>
          </div>
        </Card>
        <Card className="p-4 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-500/15 flex items-center justify-center text-red-400">
            <AlertCircle className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs text-slate-400">Pending Balance</div>
            <div className="text-lg font-bold text-red-400">₹{totalPending.toLocaleString()}</div>
          </div>
        </Card>
      </div>

      <Card>
        <Table
          columns={columns}
          data={invoices}
          loading={loading}
          emptyMessage="No invoices generated yet."
        />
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
          itemLabel="invoices"
        />
      </Card>

      {/* Invoice Preview Modal */}
      <Modal
        open={!!selected}
        onClose={() => setSelected(null)}
        title={`Invoice ${selected?.invoiceNumber}`}
        maxWidth="max-w-2xl"
      >
        {selected && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
              <div>
                <div className="text-slate-500 text-xs mb-1">Order #</div>
                <div className="font-mono text-amber-300 font-semibold">
                  {selected.order?.orderNumber || '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Customer</div>
                <div className="text-slate-200 font-medium">
                  {selected.order?.customer?.name ||
                    `${selected.order?.customer?.firstName || ''} ${selected.order?.customer?.lastName || ''}`.trim() ||
                    '—'}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Invoice Date</div>
                <div className="text-slate-300">
                  {new Date(selected.invoiceDate || selected.createdAt).toLocaleDateString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Order Status</div>
                {selected.order?.status ? <StatusPill status={selected.order.status} /> : '—'}
              </div>
            </div>

            {selected.order?.items?.length > 0 && (
              <div>
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">
                  Billed Items
                </div>
                <div className="space-y-2">
                  {selected.order.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-700/40 text-sm"
                    >
                      <div>
                        <div className="text-slate-200 font-medium">
                          {item.design?.name || 'Custom Garment'}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 flex gap-2">
                          {item.design?.sku && (
                            <span className="font-mono text-amber-400">SKU: {item.design.sku}</span>
                          )}
                          <span>Qty: {item.quantity}</span>
                          <span>Rate: ₹{Number(item.unitStitchingPrice || 0).toLocaleString()}</span>
                        </div>
                      </div>
                      <div className="text-amber-300 font-semibold">
                        ₹{Number(item.itemTotal || 0).toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-700/40 space-y-2 text-sm">
              <div className="flex justify-between text-slate-400">
                <span>Subtotal</span>
                <span>₹{Number(selected.subtotal || 0).toLocaleString()}</span>
              </div>
              {Number(selected.deliveryCharge || 0) > 0 && (
                <div className="flex justify-between text-slate-400">
                  <span>Delivery Fee</span>
                  <span>₹{Number(selected.deliveryCharge).toLocaleString()}</span>
                </div>
              )}
              {Number(selected.discountAmount || 0) > 0 && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount</span>
                  <span>-₹{Number(selected.discountAmount).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-100 font-bold pt-2 border-t border-slate-800">
                <span>Total Amount</span>
                <span className="text-amber-300">₹{Number(selected.totalAmount || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>Amount Paid</span>
                <span>₹{Number(selected.amountPaid || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="text-slate-300">Balance Due</span>
                <span className={Number(selected.balanceDue || 0) > 0 ? 'text-red-400' : 'text-emerald-400'}>
                  ₹{Number(selected.balanceDue || 0).toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <Button
                onClick={() => downloadPDF(selected)}
                className="flex items-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Invoice (PDF)
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
