import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import apiClient from '../../api/axiosClient';
import { useAuth } from '../../contexts/AuthContext';
import { Card, Badge, Button, Spinner, StatusPill } from '../../components/ui';
import { ShoppingBag, Ruler, CreditCard, TrendingUp, ArrowRight, Package } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [measurements, setMeasurements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/orders/my?limit=5').catch(() => ({ data: { data: { orders: [] } } })),
      apiClient.get('/customer-measurements').catch(() => ({ data: { data: [] } })),
    ]).then(([ordRes, measRes]) => {
      setOrders(ordRes.data?.data?.orders || []);
      const profilesList = measRes.data?.data?.profiles || (Array.isArray(measRes.data?.data) ? measRes.data.data : []);
      setMeasurements(profilesList);
    }).finally(() => setLoading(false));
  }, []);

  const totalSpent = orders.reduce((s, o) => s + Number(o.totalAmount || 0), 0);
  const activeOrders = orders.filter(o => !['DELIVERED', 'CANCELLED'].includes(o.status)).length;

  if (loading) return (
    <div className="flex justify-center items-center min-h-96">
      <Spinner size="lg" />
    </div>
  );

  return (
    <div className="p-6 space-y-8 max-w-7xl mx-auto">
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-serif font-bold text-slate-100">
            Welcome back, {user?.name?.split(' ')[0]} 👋
          </h1>
          <p className="text-slate-400 text-sm mt-1">Here's what's happening with your orders today.</p>
        </div>
        <Link to="/catalog">
          <Button size="md">Browse Catalog <ArrowRight className="w-4 h-4" /></Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Orders', value: orders.length, icon: ShoppingBag, color: 'text-blue-400', bg: 'bg-blue-500/10' },
          { label: 'Active Orders', value: activeOrders, icon: TrendingUp, color: 'text-amber-400', bg: 'bg-amber-500/10' },
          { label: 'Measurements', value: measurements.length, icon: Ruler, color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
          { label: 'Total Spent', value: `₹${totalSpent.toLocaleString()}`, icon: CreditCard, color: 'text-purple-400', bg: 'bg-purple-500/10' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <Card key={label} className="p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-100">{value}</div>
            <div className="text-xs text-slate-400 mt-1">{label}</div>
          </Card>
        ))}
      </div>

      {/* Recent Orders */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-100">Recent Orders</h2>
          <Link to="/orders" className="text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors flex items-center gap-1">
            View all <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {orders.length === 0 ? (
          <Card className="p-10 text-center">
            <ShoppingBag className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">No orders yet.</p>
            <Link to="/catalog">
              <Button variant="outline" size="sm" className="mt-4">Browse Catalog</Button>
            </Link>
          </Card>
        ) : (
          <Card className="divide-y divide-slate-700/50">
            {orders.slice(0, 5).map(order => (
              <div key={order.id} className="flex items-center justify-between p-4 hover:bg-slate-700/20 transition-colors">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-700/60 flex items-center justify-center">
                    <Package className="w-4 h-4 text-slate-400" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-200">{order.orderNumber}</div>
                    <div className="text-xs text-slate-500">{order.items?.length || 0} item(s) · ₹{Number(order.totalAmount).toLocaleString()}</div>
                  </div>
                </div>
                <StatusPill status={order.status} />
              </div>
            ))}
          </Card>
        )}
      </div>

      {/* Measurement profiles */}
      <div>
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-slate-100">Measurement Profiles</h2>
          <Link to="/measurements" className="text-amber-400 hover:text-amber-300 text-sm font-medium transition-colors flex items-center gap-1">
            Manage <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
        {measurements.length === 0 ? (
          <Card className="p-10 text-center">
            <Ruler className="w-10 h-10 text-slate-600 mx-auto mb-3" />
            <p className="text-slate-400 text-sm">No measurement profiles yet.</p>
            <Link to="/measurements">
              <Button variant="outline" size="sm" className="mt-4">Add Measurements</Button>
            </Link>
          </Card>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {measurements.slice(0, 3).map(m => (
              <Card key={m.id} className="p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Ruler className="w-4 h-4 text-amber-400" />
                  <span className="font-medium text-slate-200 text-sm">{m.profileName || m.label}</span>
                  {m.isActive && <Badge color="emerald" size="xs">Active</Badge>}
                </div>
                <div className="text-xs text-slate-500">
                  {m.template?.category?.name || m.category?.name || 'Custom Garment'} · {new Date(m.createdAt).toLocaleDateString()}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
