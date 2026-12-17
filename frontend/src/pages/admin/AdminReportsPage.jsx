import React, { useState, useEffect } from 'react';
import apiClient from '../../api/axiosClient';
import { Card, Spinner, Button, Table, EmptyState, Modal, Input, Select } from '../../components/ui';
import { BarChart3, TrendingUp, TrendingDown, DollarSign, Calendar } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import toast from 'react-hot-toast';

export default function AdminReportsPage() {
  const [period, setPeriod] = useState('monthly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiClient.get(`/reports/${period}`)
      .then(r => setReport(r.data?.data || null))
      .catch(() => toast.error('Failed to load report'))
      .finally(() => setLoading(false));
  }, [period]);

  const summary = report?.summary || {};
  const chartData = report?.revenueData || report?.daily || report?.weekly || report?.monthly || [];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">Reports & Analytics</h1>
          <p className="text-slate-400 text-sm mt-1">Financial performance overview</p>
        </div>
        <div className="flex gap-2">
          {['daily','weekly','monthly'].map(p => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-4 py-2 rounded-lg text-xs font-medium capitalize transition-colors ${period === p ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30' : 'text-slate-400 hover:text-slate-200 border border-slate-700/40'}`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Revenue', value: `₹${Number(summary.totalRevenue || 0).toLocaleString()}`, icon: TrendingUp, color: 'text-amber-400', bg: 'bg-amber-500/10' },
              { label: 'Total Collected', value: `₹${Number(summary.totalCollected || 0).toLocaleString()}`, icon: DollarSign, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
              { label: 'Total Expenses', value: `₹${Number(summary.totalExpenses || 0).toLocaleString()}`, icon: TrendingDown, color: 'text-red-400', bg: 'bg-red-500/10' },
              { label: 'Gross Profit', value: `₹${Number((summary.totalCollected || 0) - (summary.totalExpenses || 0)).toLocaleString()}`, icon: BarChart3, color: 'text-blue-400', bg: 'bg-blue-500/10' },
            ].map(({ label, value, icon: Icon, color, bg }) => (
              <Card key={label} className="p-5">
                <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div className="text-xl font-bold text-slate-100">{value}</div>
                <div className="text-xs text-slate-400 mt-1">{label}</div>
              </Card>
            ))}
          </div>

          {/* Chart */}
          {chartData.length > 0 && (
            <Card className="p-5">
              <h2 className="font-semibold text-slate-100 mb-5 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" /> Revenue vs Expenses
              </h2>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="label" stroke="#475569" tick={{ fontSize: 11 }} />
                  <YAxis stroke="#475569" tick={{ fontSize: 11 }} tickFormatter={v => `₹${(v/1000).toFixed(0)}k`} />
                  <Tooltip
                    contentStyle={{ background: '#1E293B', border: '1px solid #334155', borderRadius: 8 }}
                    formatter={v => `₹${Number(v).toLocaleString()}`}
                  />
                  <Bar dataKey="revenue" fill="#F59E0B" radius={[4,4,0,0]} name="Revenue" />
                  <Bar dataKey="expenses" fill="#EF4444" radius={[4,4,0,0]} name="Expenses" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Orders breakdown */}
          {report?.orders && (
            <Card className="p-5">
              <h2 className="font-semibold text-slate-100 mb-4">Orders Breakdown</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-center">
                {Object.entries(report.orders).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-xl bg-slate-900/50 border border-slate-700/40">
                    <div className="text-2xl font-bold text-slate-100">{v}</div>
                    <div className="text-xs text-slate-500 mt-1 capitalize">{k.replace(/([A-Z])/g, ' $1').trim()}</div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
