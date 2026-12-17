import React, { useState, useEffect } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Button, Spinner, EmptyState, Badge, Modal, StatusPill } from '../../components/ui';
import { CreditCard, Upload, Plus, CheckCircle, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CustomerPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showUpload, setShowUpload] = useState(false);

  const fetchData = async () => {
    try {
      const [payRes, ordRes] = await Promise.all([
        apiClient.get('/payments/my'),
        apiClient.get('/orders/my?limit=50'),
      ]);
      setPayments(payRes.data?.data || []);
      setOrders((ordRes.data?.data?.orders || []).filter(o => o.status !== 'CANCELLED'));
    } catch { toast.error('Failed to load payments'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchData(); }, []);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Payments</h1>
          <p className="text-slate-400 text-sm mt-1">Upload UPI screenshots or view payment history</p>
        </div>
        <Button onClick={() => setShowUpload(true)}>
          <Upload className="w-4 h-4" /> Upload Payment
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments yet"
          description="Upload your UPI payment screenshot to get started."
          action={<Button onClick={() => setShowUpload(true)}><Upload className="w-4 h-4" /> Upload Payment</Button>}
        />
      ) : (
        <div className="space-y-3">
          {payments.map(p => (
            <Card key={p.id} className="p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-700/60 flex items-center justify-center">
                    <CreditCard className="w-4 h-4 text-amber-400" />
                  </div>
                  <div>
                    <div className="font-semibold text-slate-100">₹{Number(p.amount).toLocaleString()}</div>
                    <div className="text-xs text-slate-500">
                      {p.paymentMethod} · Order: {p.order?.orderNumber || p.orderId?.slice(-8)}
                    </div>
                    {p.transactionId && (
                      <div className="text-xs text-slate-600 mt-0.5">TXN: {p.transactionId}</div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusPill status={p.status} />
                  <div className="text-xs text-slate-500">{new Date(p.createdAt).toLocaleDateString()}</div>
                </div>
              </div>
              {p.rejectionReason && (
                <div className="mt-3 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                  Rejection reason: {p.rejectionReason}
                </div>
              )}
              {p.screenshotUrl && (
                <div className="mt-3">
                  <img src={`http://localhost:5001${p.screenshotUrl}`} alt="Payment screenshot" className="h-24 rounded-lg object-cover border border-slate-700/40" />
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Modal open={showUpload} onClose={() => setShowUpload(false)} title="Upload UPI Payment">
        <UploadPaymentForm orders={orders} onSuccess={() => { setShowUpload(false); fetchData(); }} />
      </Modal>
    </div>
  );
}

function UploadPaymentForm({ orders, onSuccess }) {
  const [orderId, setOrderId] = useState('');
  const [amount, setAmount] = useState('');
  const [txnId, setTxnId] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleOrderChange = (selectedId) => {
    setOrderId(selectedId);
    const ord = orders.find((o) => o.id === selectedId);
    if (ord && Number(ord.balanceDue || 0) > 0) {
      setAmount(String(ord.balanceDue));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!orderId || !amount || !file) return toast.error('Order, amount, and screenshot are required');
    setSubmitting(true);
    try {
      const fd = new FormData();
      fd.append('orderId', orderId);
      fd.append('amount', String(amount));
      fd.append('paymentMethod', 'UPI');
      if (txnId) {
        fd.append('upiTransactionId', txnId.trim());
        fd.append('transactionId', txnId.trim());
        fd.append('referenceNumber', txnId.trim());
      }
      fd.append('screenshot', file);
      await apiClient.post('/payments/upi', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('UPI payment submitted for review!');
      onSuccess();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Order</label>
        <select
          value={orderId}
          onChange={e => handleOrderChange(e.target.value)}
          className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        >
          <option value="">Select order...</option>
          {orders.map(o => (
            <option key={o.id} value={o.id}>{o.orderNumber} — Balance: ₹{Number(o.balanceDue || 0).toLocaleString()}</option>
          ))}
        </select>
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Amount Paid (₹)</label>
        <input
          type="number" min="1" step="0.01"
          value={amount} onChange={e => setAmount(e.target.value)}
          placeholder="0.00"
          className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">UPI Transaction ID (Optional)</label>
        <input
          type="text" value={txnId} onChange={e => setTxnId(e.target.value)}
          placeholder="e.g. 123456789012"
          className="w-full px-4 py-3 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Payment Screenshot</label>
        <div
          onClick={() => document.getElementById('screenshot-upload').click()}
          className="border-2 border-dashed border-slate-700/60 hover:border-amber-500/40 rounded-xl p-6 text-center cursor-pointer transition-colors"
        >
          {file ? (
            <div className="text-emerald-400 text-sm font-medium">{file.name}</div>
          ) : (
            <>
              <Upload className="w-6 h-6 text-slate-500 mx-auto mb-2" />
              <div className="text-sm text-slate-400">Click to upload screenshot</div>
              <div className="text-xs text-slate-600 mt-1">PNG, JPG up to 5MB</div>
            </>
          )}
        </div>
        <input
          id="screenshot-upload" type="file" accept="image/*"
          className="hidden" onChange={e => setFile(e.target.files[0])}
        />
      </div>

      <Button type="submit" className="w-full" loading={submitting}>
        Submit Payment for Review
      </Button>
    </form>
  );
}
