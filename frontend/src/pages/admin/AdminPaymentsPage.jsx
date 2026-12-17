import React, { useState, useEffect, useCallback } from 'react';
import apiClient, { resolveMediaUrl } from '../../api/axiosClient';
import { Card, Button, Spinner, EmptyState, StatusPill, Modal, Badge, Pagination } from '../../components/ui';
import { CreditCard, CheckCircle, XCircle, Eye, Search, ExternalLink, Plus, Banknote, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const FILTER_TABS = [
  { key: 'UNDER_REVIEW', label: 'Under Review' },
  { key: 'UNPAID', label: 'Unpaid / Cash Due' },
  { key: 'APPROVED', label: 'Approved' },
  { key: 'REJECTED', label: 'Rejected' },
  { key: '', label: 'All' },
];

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [matchedUnpaidOrders, setMatchedUnpaidOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('UNDER_REVIEW');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);
  const [rejReason, setRejReason] = useState('');
  const [adminNotes, setAdminNotes] = useState('');
  const [processing, setProcessing] = useState(false);

  // Pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [payTotal, setPayTotal] = useState(0);
  const [payTotalPages, setPayTotalPages] = useState(1);
  const [unpaidTotal, setUnpaidTotal] = useState(0);
  const [unpaidTotalPages, setUnpaidTotalPages] = useState(1);

  // Cash collection modal state
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [unpaidOrders, setUnpaidOrders] = useState([]);
  const [cashOrderSearch, setCashOrderSearch] = useState('');
  const [cashOrderId, setCashOrderId] = useState('');
  const [lockedCashOrder, setLockedCashOrder] = useState(null);
  const [cashAmount, setCashAmount] = useState('');
  const [cashNotes, setCashNotes] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const trimmedSearch = search.trim();
      const shouldFetchPayments = statusFilter !== 'UNPAID';
      const shouldFetchUnpaid = statusFilter === 'UNPAID' || trimmedSearch !== '';

      const payPromise = shouldFetchPayments
        ? apiClient.get(
            `/payments?${new URLSearchParams({
              page: String(page),
              limit: String(limit),
              ...(statusFilter ? { status: statusFilter } : {}),
              ...(trimmedSearch ? { search: trimmedSearch } : {}),
            })}`
          )
        : Promise.resolve({ data: { data: [], pagination: { total: 0, totalPages: 1 } } });

      const unpaidPromise = shouldFetchUnpaid
        ? apiClient.get(
            `/orders?${new URLSearchParams({
              unpaidOnly: 'true',
              page: String(page),
              limit: String(limit),
              ...(trimmedSearch ? { search: trimmedSearch } : {}),
            })}`
          )
        : Promise.resolve({ data: { data: { orders: [], pagination: { total: 0, totalPages: 1 } } } });

      const [payRes, ordRes] = await Promise.all([payPromise, unpaidPromise]);
      const payList = payRes.data?.data || [];
      setPayments(payList);
      setPayTotal(payRes.data?.pagination?.total ?? payList.length);
      setPayTotalPages(payRes.data?.pagination?.totalPages ?? 1);

      const ordList = ordRes.data?.data?.orders || [];
      setMatchedUnpaidOrders(ordList);
      setUnpaidTotal(ordRes.data?.data?.pagination?.total ?? ordList.length);
      setUnpaidTotalPages(ordRes.data?.data?.pagination?.totalPages ?? 1);
    } catch {
      toast.error('Failed to load payments');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, page, limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const approve = async (id) => {
    setProcessing(true);
    try {
      await apiClient.patch(`/payments/${id}/approve`, {
        ...(adminNotes.trim() ? { notes: adminNotes.trim() } : {}),
      });
      toast.success('Payment approved & order balance updated!');
      setSelected(null);
      setAdminNotes('');
      setRejReason('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to approve payment');
    } finally {
      setProcessing(false);
    }
  };

  const reject = async (id) => {
    if (!rejReason.trim() || rejReason.trim().length < 3) {
      return toast.error('Please enter a rejection reason (at least 3 characters)');
    }
    setProcessing(true);
    try {
      await apiClient.patch(`/payments/${id}/reject`, {
        rejectionReason: rejReason.trim(),
        ...(adminNotes.trim() ? { notes: adminNotes.trim() } : {}),
      });
      toast.success('Payment rejected');
      setSelected(null);
      setRejReason('');
      setAdminNotes('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to reject payment');
    } finally {
      setProcessing(false);
    }
  };

  const getScreenshotUrl = (p) => p?.screenshotUrl || p?.verification?.screenshotUrl || null;
  const getTxnRef = (p) =>
    p?.upiTransactionId || p?.verification?.upiTransactionId || p?.transactionId || p?.referenceNumber || p?.transactionNumber;

  const fetchUnpaidOrdersForModal = useCallback(async (queryText = '') => {
    try {
      const params = new URLSearchParams({ unpaidOnly: 'true', limit: '50' });
      if (queryText.trim()) params.set('search', queryText.trim());
      const { data } = await apiClient.get(`/orders?${params}`);
      const list = data.data?.orders || [];
      setUnpaidOrders(list);
      return list;
    } catch {
      toast.error('Failed to load unpaid orders');
      return [];
    }
  }, []);

  const openCashModal = async (preselectedOrder = null) => {
    setCashModalOpen(true);
    setCashNotes('Cash collected at shop counter');
    if (preselectedOrder) {
      setLockedCashOrder(preselectedOrder);
      setCashOrderId(preselectedOrder.id);
      setCashAmount(String(Number(preselectedOrder.remainingBalance ?? preselectedOrder.balanceDue ?? 0)));
      setCashOrderSearch('');
      setUnpaidOrders([preselectedOrder]);
    } else {
      setLockedCashOrder(null);
      setCashOrderSearch('');
      const list = await fetchUnpaidOrdersForModal('');
      if (list[0]) {
        setCashOrderId(list[0].id);
        setCashAmount(String(Number(list[0].remainingBalance ?? list[0].balanceDue ?? 0)));
      } else {
        setCashOrderId('');
        setCashAmount('');
      }
    }
  };

  const handleCashModalSearchChange = async (val) => {
    setCashOrderSearch(val);
    const list = await fetchUnpaidOrdersForModal(val);
    if (list[0]) {
      setCashOrderId(list[0].id);
      setCashAmount(String(Number(list[0].remainingBalance ?? list[0].balanceDue ?? 0)));
    }
  };

  const handleOrderSelectForCash = (orderId) => {
    setCashOrderId(orderId);
    const ord = unpaidOrders.find((o) => o.id === orderId);
    if (ord) {
      setCashAmount(String(Number(ord.remainingBalance ?? ord.balanceDue ?? 0)));
    }
  };

  const submitCashPayment = async (e) => {
    e.preventDefault();
    const amt = Number(cashAmount);
    if (!cashOrderId || !amt || amt <= 0) return toast.error('Select order and enter valid cash amount');
    setProcessing(true);
    try {
      await apiClient.post('/payments/cash', {
        orderId: cashOrderId,
        amount: amt,
        notes: cashNotes.trim() || 'Cash collected at shop counter',
      });
      toast.success(`Cash payment of ₹${amt.toLocaleString()} received & order approved!`);
      setCashModalOpen(false);
      setLockedCashOrder(null);
      setCashAmount('');
      setCashNotes('');
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record cash payment');
    } finally {
      setProcessing(false);
    }
  };

  const hasNothingToShow =
    statusFilter === 'UNPAID'
      ? matchedUnpaidOrders.length === 0
      : payments.length === 0 && matchedUnpaidOrders.length === 0;

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Payment Verifier</h1>
          <p className="text-slate-400 text-sm mt-1">
            Verify online UPI payments or collect cash for unpaid shop orders
          </p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <Button
            size="sm"
            variant="primary"
            onClick={() => openCashModal(null)}
            className="flex items-center gap-1.5 !text-xs mr-2"
          >
            <Plus className="w-3.5 h-3.5" /> Record Shop / Cash Payment
          </Button>
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                statusFilter === tab.key
                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-slate-700/40'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
        <input
          placeholder="Search order # (e.g. ORD-405265-3236), TXN ID, customer..."
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
        />
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Spinner />
        </div>
      ) : hasNothingToShow ? (
        <EmptyState
          icon={CreditCard}
          title="No payments or unpaid orders found"
          description="Try clearing your search or switching status filters."
        />
      ) : (
        <div className="space-y-6">
          {/* Online / Recorded Payment Transactions */}
          {statusFilter !== 'UNPAID' && payments.length > 0 && (
            <div className="space-y-3">
              {search.trim() !== '' && (
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Online / Recorded Payments ({payments.length})
                </div>
              )}
              {payments.map((p) => {
                const imgUrl = getScreenshotUrl(p);
                const txnRef = getTxnRef(p);
                const isPending = p.status === 'UNDER_REVIEW' || p.status === 'PENDING_VERIFICATION';
                return (
                  <Card
                    key={p.id}
                    className="p-4 hover:border-amber-500/40 transition-all cursor-pointer"
                    onClick={() => setSelected(p)}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-4">
                        {imgUrl ? (
                          <img
                            src={resolveMediaUrl(imgUrl)}
                            alt="Screenshot"
                            className="w-14 h-14 rounded-lg object-cover border border-slate-700/60 shrink-0 bg-slate-900"
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-lg bg-slate-800/80 border border-slate-700/40 flex items-center justify-center text-amber-400 shrink-0">
                            <CreditCard className="w-6 h-6" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-amber-300 text-base">
                              ₹{Number(p.amount).toLocaleString()}
                            </span>
                            <Badge color="slate" size="xs">{p.paymentMethod}</Badge>
                          </div>
                          <div className="text-sm font-medium text-slate-200 mt-0.5">
                            {p.order?.customer?.name || 'Customer'}
                            {p.order?.customer?.phone && (
                              <span className="text-xs text-slate-500 ml-2">({p.order.customer.phone})</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            Order: <span className="font-mono text-slate-300">{p.order?.orderNumber}</span>
                            {txnRef && <span className="ml-2 font-mono text-slate-500">· TXN: {txnRef}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <StatusPill status={p.status} />
                          <Button
                            size="sm"
                            variant={isPending ? 'primary' : 'secondary'}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(p);
                            }}
                            className="flex items-center gap-1.5 !text-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            {isPending ? 'Review & Approve' : 'View Details'}
                          </Button>
                        </div>
                        <div className="text-xs text-slate-500">
                          {new Date(p.createdAt).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
              <Card>
                <Pagination
                  page={page}
                  totalPages={payTotalPages}
                  total={payTotal}
                  limit={limit}
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                  itemLabel="payments"
                />
              </Card>
            </div>
          )}

          {/* Unpaid / Offline Cash Collection Orders */}
          {(statusFilter === 'UNPAID' || (search.trim() !== '' && matchedUnpaidOrders.length > 0)) && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-300 uppercase tracking-wider">
                <AlertCircle className="w-4 h-4" />
                <span>
                  {statusFilter === 'UNPAID'
                    ? `Orders with Pending Cash / Offline Balance (${matchedUnpaidOrders.length})`
                    : payments.length === 0
                    ? `No online payment submitted — Collect Cash & Approve (${matchedUnpaidOrders.length})`
                    : `Matching Order(s) with Remaining Balance Due (${matchedUnpaidOrders.length})`}
                </span>
              </div>
              {matchedUnpaidOrders.map((ord) => {
                const hasOnlinePending = ord.paymentTransactions?.some(
                  (pt) => pt.status === 'PENDING_VERIFICATION' || pt.status === 'UNDER_REVIEW'
                );
                const noOnlineAtAll = !ord.paymentTransactions || ord.paymentTransactions.length === 0;
                const due = Number(ord.remainingBalance ?? ord.balanceDue ?? 0);
                return (
                  <Card key={ord.id} className="p-4 border-amber-500/30 bg-slate-800/70">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-start gap-3.5">
                        <div className="w-12 h-12 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
                          <Banknote className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-sm font-bold text-amber-300">
                              {ord.orderNumber}
                            </span>
                            <StatusPill status={ord.status} />
                            {noOnlineAtAll ? (
                              <Badge color="amber" size="xs">No Online Payment Submitted</Badge>
                            ) : hasOnlinePending ? (
                              <Badge color="blue" size="xs">Online Review Pending</Badge>
                            ) : (
                              <Badge color="slate" size="xs">Balance Due</Badge>
                            )}
                          </div>
                          <div className="text-sm font-medium text-slate-200 mt-1">
                            {ord.customer?.name || `${ord.customer?.firstName || ''} ${ord.customer?.lastName || ''}`.trim() || 'Customer'}
                            {ord.customer?.phone && (
                              <span className="text-xs text-slate-400 ml-2">({ord.customer.phone})</span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5 flex flex-wrap gap-x-3">
                            <span>Order Total: ₹{Number(ord.totalAmount).toLocaleString()}</span>
                            <span>Paid: ₹{Number(ord.verifiedAmountPaid || 0).toLocaleString()}</span>
                            <span className="text-red-400 font-semibold">
                              Due: ₹{due.toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Button
                          size="sm"
                          variant="success"
                          onClick={() => openCashModal(ord)}
                          className="flex items-center gap-1.5 !text-xs whitespace-nowrap"
                        >
                          <Banknote className="w-4 h-4" /> Collect Cash &amp; Approve
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
              <Card>
                <Pagination
                  page={page}
                  totalPages={unpaidTotalPages}
                  total={unpaidTotal}
                  limit={limit}
                  onPageChange={setPage}
                  onLimitChange={(newLimit) => {
                    setLimit(newLimit);
                    setPage(1);
                  }}
                  itemLabel="unpaid orders"
                />
              </Card>
            </div>
          )}
        </div>
      )}

      {/* Detail & Status Change Modal */}
      <Modal
        open={!!selected}
        onClose={() => {
          setSelected(null);
          setRejReason('');
          setAdminNotes('');
        }}
        title="Payment Details & Verification"
        maxWidth="max-w-xl"
      >
        {selected && (
          <div className="space-y-5">
            {getScreenshotUrl(selected) && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span className="font-semibold uppercase tracking-wider">Payment Proof Screenshot</span>
                  <a
                    href={resolveMediaUrl(getScreenshotUrl(selected))}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-amber-400 hover:text-amber-300 flex items-center gap-1"
                  >
                    Open Full Size <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
                <div className="rounded-xl overflow-hidden border border-slate-700/60 bg-slate-950/60">
                  <img
                    src={resolveMediaUrl(getScreenshotUrl(selected))}
                    alt="Payment proof"
                    className="w-full max-h-72 object-contain"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-sm p-4 rounded-xl bg-slate-900/60 border border-slate-800">
              <div>
                <div className="text-slate-500 text-xs mb-1">Customer</div>
                <div className="text-slate-200 font-medium">{selected.order?.customer?.name || '—'}</div>
                {selected.order?.customer?.phone && (
                  <div className="text-xs text-slate-400">{selected.order.customer.phone}</div>
                )}
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Order Number</div>
                <div className="text-amber-300 font-mono text-xs font-bold">{selected.order?.orderNumber}</div>
                {selected.order?.totalAmount !== undefined && (
                  <div className="text-xs text-slate-400 mt-0.5">
                    Order Total: ₹{Number(selected.order.totalAmount).toLocaleString()} · Bal: ₹
                    {Number(selected.order.remainingBalance || 0).toLocaleString()}
                  </div>
                )}
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Submitted Amount</div>
                <div className="text-amber-300 font-bold text-lg">
                  ₹{Number(selected.amount).toLocaleString()}
                </div>
              </div>
              <div>
                <div className="text-slate-500 text-xs mb-1">Status & Method</div>
                <div className="flex items-center gap-2">
                  <StatusPill status={selected.status} />
                  <Badge color="slate" size="xs">{selected.paymentMethod}</Badge>
                </div>
              </div>
              {getTxnRef(selected) && (
                <div className="col-span-2">
                  <div className="text-slate-500 text-xs mb-1">UPI / Transaction Reference ID</div>
                  <div className="text-slate-100 font-mono text-xs bg-slate-950/70 px-3 py-2 rounded-lg border border-slate-800">
                    {getTxnRef(selected)}
                  </div>
                </div>
              )}
              {selected.receiptNumber && (
                <div className="col-span-2">
                  <div className="text-slate-500 text-xs mb-1">Receipt Number</div>
                  <div className="text-emerald-400 font-mono text-xs">{selected.receiptNumber}</div>
                </div>
              )}
              {selected.notes && (
                <div className="col-span-2">
                  <div className="text-slate-500 text-xs mb-1">Notes</div>
                  <div className="text-slate-300 text-xs">{selected.notes}</div>
                </div>
              )}
            </div>

            {(selected.status === 'UNDER_REVIEW' || selected.status === 'PENDING_VERIFICATION') && (
              <div className="space-y-4 pt-2 border-t border-slate-800">
                <div>
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Verification Note (Optional)
                  </label>
                  <input
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="e.g. Verified in HDFC bank statement"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                  />
                </div>

                <Button
                  variant="success"
                  className="w-full flex items-center justify-center gap-2"
                  onClick={() => approve(selected.id)}
                  loading={processing}
                >
                  <CheckCircle className="w-4 h-4" /> Approve Payment &amp; Update Balance
                </Button>

                <div className="pt-2 border-t border-slate-800/80">
                  <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
                    Or Reject Payment (Reason Required)
                  </label>
                  <textarea
                    value={rejReason}
                    onChange={(e) => setRejReason(e.target.value)}
                    placeholder="Why is this payment being rejected?"
                    rows={2}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 placeholder:text-slate-500 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-red-400/50"
                  />
                  <Button
                    variant="danger"
                    className="w-full mt-2 flex items-center justify-center gap-2"
                    onClick={() => reject(selected.id)}
                    loading={processing}
                  >
                    <XCircle className="w-4 h-4" /> Reject Payment
                  </Button>
                </div>
              </div>
            )}

            {(selected.status === 'REJECTED' || selected.verification?.status === 'REJECTED') &&
              (selected.rejectionReason || selected.verification?.rejectionReason) && (
                <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
                  Rejection Reason: {selected.rejectionReason || selected.verification?.rejectionReason}
                </div>
              )}
          </div>
        )}
      </Modal>

      {/* Record Shop / Counter Cash Payment Modal */}
      <Modal
        open={cashModalOpen}
        onClose={() => {
          setCashModalOpen(false);
          setLockedCashOrder(null);
        }}
        title={
          lockedCashOrder
            ? `Collect Cash — ${lockedCashOrder.orderNumber}`
            : 'Record Shop / Cash Payment'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={submitCashPayment} className="space-y-4">
          {lockedCashOrder ? (
            <div className="p-3.5 rounded-xl bg-slate-900/70 border border-amber-500/30 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Order #</span>
                <span className="font-mono font-bold text-amber-300">{lockedCashOrder.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Customer</span>
                <span className="text-slate-200 font-medium">
                  {lockedCashOrder.customer?.name ||
                    `${lockedCashOrder.customer?.firstName || ''} ${lockedCashOrder.customer?.lastName || ''}`.trim() ||
                    'Customer'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Remaining Balance Due</span>
                <span className="text-red-400 font-bold">
                  ₹{Number(lockedCashOrder.remainingBalance ?? lockedCashOrder.balanceDue ?? 0).toLocaleString()}
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">
                Search &amp; Select Unpaid Order
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                <input
                  type="text"
                  value={cashOrderSearch}
                  onChange={(e) => handleCashModalSearchChange(e.target.value)}
                  placeholder="Type order # (ORD-...) or customer name..."
                  className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700/60 text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-amber-400/50"
                />
              </div>
              <select
                required
                value={cashOrderId}
                onChange={(e) => handleOrderSelectForCash(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
              >
                {unpaidOrders.length === 0 ? (
                  <option value="">No unpaid orders found</option>
                ) : (
                  unpaidOrders.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.orderNumber} — {o.customer?.name || 'Customer'} (Due: ₹
                      {Number(o.remainingBalance ?? o.balanceDue ?? 0).toLocaleString()})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block mb-1.5">
              Cash Amount Received (₹)
            </label>
            <input
              type="number"
              min="1"
              max={
                lockedCashOrder
                  ? Number(lockedCashOrder.remainingBalance ?? lockedCashOrder.balanceDue ?? 0)
                  : undefined
              }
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
              placeholder="e.g. Paid in cash at shop counter"
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700/60 text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-amber-400/50"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCashModalOpen(false);
                setLockedCashOrder(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="success"
              loading={processing}
              disabled={!cashOrderId}
            >
              Confirm Cash &amp; Approve Payment
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
