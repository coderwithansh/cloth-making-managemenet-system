import React, { useState, useEffect } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Spinner, StatusPill } from '../../components/ui';
import {
  ShoppingBag, CreditCard, Users, TrendingUp, Package,
  ArrowUpRight, ArrowDownRight, BarChart2, Activity
} from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';

const PIE_COLORS = ['#F59E0B', '#10B981', '#6366F1', '#EF4444', '#8B5CF6', '#EC4899'];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recentOrders, setRecentOrders] = useState([]);
  const [pendingPayments, setPendingPayments] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/reports/summary').catch(() => ({ data: { data: {} } })),
      apiClient.get('/orders?limit=5&sortBy=createdAt&sortOrder=desc').catch(() => ({ data: { data: { orders: [] } } })),
      apiClient.get('/payments?status=UNDER_REVIEW&limit=5').catch(() => ({ data: { data: [] } })),
    ]).then(([sumRes, ordRes, payRes]) => {
      setStats(sumRes.data?.data || {});
      setRecentOrders(ordRes.data?.data?.orders || []);
      setPendingPayments(payRes.data?.data || []);
    }).finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div className="flex justify-center items-center min-h-screen">
      <Spinner size="xl" />
    </div>
  );

  const unpaidOrders = stats?.unpaidOrders || [];
  const outstandingAmount = Number(stats?.kpis?.outstandingBalances || 0);

  const kpis = [
    { label: 'Total Revenue', value: `₹${Number(stats?.totalRevenue || 0).toLocaleString()}`, icon: TrendingUp, color: 'text-amber-400', bg: 'bg-amber-500/10', trend: '+12%' },
    { label: 'Active Orders', value: stats?.activeOrders || 0, icon: ShoppingBag, color: 'text-blue-400', bg: 'bg-blue-500/10', trend: '+3' },
    {
      label: 'Pending Payments',
      value: `₹${outstandingAmount.toLocaleString()}`,
      sub: `${stats?.unpaidOrdersCount || 0} unpaid orders · ${stats?.pendingPayments || 0} UPI reviews`,
      icon: CreditCard,
      color: 'text-orange-400',
      bg: 'bg-orange-500/10',
      trend: null,
    },
    { label: 'Total Customers', value: stats?.totalCustomers || 0, icon: Users, color: 'text-emerald-400', bg: 'bg-emerald-500/10', trend: '+8' },
  ];

  const orderStatusData = stats?.ordersByStatus
    ? Object.entries(stats.ordersByStatus).map(([name, value]) => ({ name: name.replace(/_/g,' '), value }))
    : [];

  const revenueData = stats?.revenueByMonth || [
    { month: 'Sep', revenue: 85000 },
    { month: 'Oct', revenue: 120000 },
    { month: 'Nov', revenue: 98000 },
  ];

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-7">
      <div>
        <h1 className="text-2xl font-serif font-bold text-slate-100">Command Center</h1>
        <p className="text-slate-400 text-sm mt-1">Real-time overview of your boutique operations</p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        {kpis.map(({ label, value, sub, icon: Icon, color, bg, trend }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center justify-between mb-3">
              <div className={`w-10 h-10 rounded-xl ${bg} flex items-center justify-center`}>
                <Icon className={`w-5 h-5 ${color}`} />
              </div>
              {trend && (
                <span className="text-xs text-emerald-400 flex items-center gap-0.5">
                  <ArrowUpRight className="w-3 h-3" /> {trend}
                </span>
              )}
            </div>
            <div className="text-2xl font-bold text-slate-100">{value}</div>
            <div className="text-xs text-slate-400 mt-1">{label}</div>
            {sub && <div className="text-[11px] text-amber-400/90 mt-1">{sub}</div>}
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Revenue Chart */}
        <Card className="lg:col-span-2 p-5">
          <div className="flex items-center justify-between mb-5">
            <h2 className="font-semibold text-slate-100 flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-amber-400" /> Revenue Trend
            </h2>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={revenueData}>
              <defs>
                <linearGradient id="rev" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                </linearGradient>
              </defs>
              <XAxis dataKey="month" stroke="#475569" tick={{ fontSize: 11 }} />
              <YAxis stroke="#475569" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
              <Tooltip
                contentStyle={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 8 }}
                labelStyle={{ color: '#94A3B8' }}
                formatter={v => [`₹${Number(v).toLocaleString()}`, 'Revenue']}
              />
              <Area type="monotone" dataKey="revenue" stroke="#F59E0B" fill="url(#rev)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </Card>

        {/* Order Status Pie */}
        {orderStatusData.length > 0 && (
          <Card className="p-5">
            <h2 className="font-semibold text-slate-100 flex items-center gap-2 mb-4">
              <Activity className="w-4 h-4 text-amber-400" /> Order Status
            </h2>
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={orderStatusData} cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={3} dataKey="value">
                  {orderStatusData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 8, fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </Card>
        )}
      </div>

      {/* Recent Orders & Pending Payments */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <div className="px-5 py-4 border-b border-slate-700/60 flex items-center justify-between">
            <h2 className="font-semibold text-slate-100 text-sm">Recent Orders</h2>
            <a href="/admin/orders" className="text-xs text-amber-400 hover:text-amber-300">View all →</a>
          </div>
          <div className="divide-y divide-slate-700/40">
            {recentOrders.length === 0 ? (
              <div className="px-5 py-6 text-center text-slate-500 text-sm">No orders yet</div>
            ) : recentOrders.map(o => (
              <div key={o.id} className="px-5 py-3 flex items-center justify-between hover:bg-slate-700/20">
                <div>
                  <div className="text-sm text-slate-200 font-medium">{o.orderNumber}</div>
                  <div className="text-xs text-slate-500">{o.customer?.name || `${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim() || 'Customer'}</div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-amber-300 text-sm font-semibold">₹{Number(o.totalAmount).toLocaleString()}</div>
                  <StatusPill status={o.status} />
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <div className="px-5 py-4 border-b border-slate-700/60 flex items-center justify-between">
            <h2 className="font-semibold text-slate-100 text-sm">
              Pending Payments {pendingPayments.length > 0 ? '& UPI Reviews' : '(Order Balances)'}
            </h2>
            <a
              href={pendingPayments.length > 0 ? '/admin/payments' : '/admin/orders'}
              className="text-xs text-amber-400 hover:text-amber-300"
            >
              View all →
            </a>
          </div>
          <div className="divide-y divide-slate-700/40">
            {pendingPayments.map(p => (
              <a
                key={p.id}
                href="/admin/payments"
                className="px-5 py-3 flex items-center justify-between hover:bg-slate-700/20 transition-colors"
              >
                <div>
                  <div className="text-sm text-amber-300 font-semibold">
                    ₹{Number(p.amount).toLocaleString()} <span className="text-xs text-slate-400 font-normal">(UPI Review)</span>
                  </div>
                  <div className="text-xs text-slate-400">
                    {p.order?.customer?.name || 'Customer'} · {p.order?.orderNumber}
                  </div>
                </div>
                <StatusPill status={p.status} />
              </a>
            ))}
            {unpaidOrders.map(o => (
              <a
                key={o.id}
                href="/admin/orders"
                className="px-5 py-3 flex items-center justify-between hover:bg-slate-700/20 transition-colors"
              >
                <div>
                  <div className="text-sm text-slate-200 font-medium">
                    {o.orderNumber} ·{' '}
                    <span className="text-slate-400 font-normal">
                      {`${o.customer?.firstName || ''} ${o.customer?.lastName || ''}`.trim() || 'Customer'}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500">
                    Total: ₹{Number(o.totalAmount).toLocaleString()} · Paid: ₹{Number(o.verifiedAmountPaid || 0).toLocaleString()}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-red-400 text-sm font-semibold">
                    ₹{Number(o.remainingBalance).toLocaleString()} due
                  </div>
                </div>
              </a>
            ))}
            {pendingPayments.length === 0 && unpaidOrders.length === 0 && (
              <div className="px-5 py-6 text-center text-slate-500 text-sm">No pending payments</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
