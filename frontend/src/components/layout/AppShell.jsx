import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { useCart } from '../../contexts/CartContext';
import apiClient from '../../api/axiosClient';
import { clsx } from 'clsx';
import toast from 'react-hot-toast';
import {
  Scissors, LayoutDashboard, ShoppingBag, Ruler, CreditCard,
  Package, Users, BarChart3, LogOut, Menu, X, Bell, ChevronDown,
  Truck, Layers, Settings, FileText, Percent, Wrench, User, CheckCheck, Shield
} from 'lucide-react';

const customerNav = [
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Catalog', href: '/catalog', icon: Layers },
  { label: 'My Orders', href: '/orders', icon: ShoppingBag },
  { label: 'Measurements', href: '/measurements', icon: Ruler },
  { label: 'Payments', href: '/payments', icon: CreditCard },
  { label: 'My Profile', href: '/profile', icon: User },
];

const adminNav = [
  { label: 'Command Center', href: '/admin', icon: LayoutDashboard },
  { label: 'Designs', href: '/admin/designs', icon: Layers },
  { label: 'Orders', href: '/admin/orders', icon: ShoppingBag },
  { label: 'Payments', href: '/admin/payments', icon: CreditCard },
  { label: 'Inventory', href: '/admin/inventory', icon: Package },
  { label: 'Delivery', href: '/admin/delivery', icon: Truck },
  { label: 'Stitching', href: '/admin/stitching', icon: Wrench },
  { label: 'Invoices', href: '/admin/invoices', icon: FileText },
  { label: 'Reports', href: '/admin/reports', icon: BarChart3 },
  { label: 'Expenses', href: '/admin/expenses', icon: Settings },
  { label: 'Marketing', href: '/admin/marketing', icon: Percent },
  { label: 'Customers', href: '/admin/customers', icon: Users },
  { label: 'Profile Settings', href: '/admin/profile', icon: User },
];

function NavItem({ item, collapsed, onNavigate }) {
  const location = useLocation();
  const isActive = location.pathname === item.href || (item.href !== '/admin' && item.href !== '/dashboard' && location.pathname.startsWith(item.href));
  return (
    <Link
      to={item.href}
      onClick={onNavigate}
      title={collapsed ? item.label : undefined}
      className={clsx(
        'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 group',
        isActive
          ? 'bg-amber-500/15 text-amber-300 border border-amber-500/20 shadow-sm shadow-amber-500/10'
          : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/80'
      )}
    >
      <item.icon className={clsx('w-4 h-4 shrink-0', isActive ? 'text-amber-400' : 'text-slate-500 group-hover:text-slate-300')} />
      {!collapsed && <span>{item.label}</span>}
    </Link>
  );
}

export default function AppShell({ children }) {
  const { user, logout, isAdmin } = useAuth();
  const { openCart, cartCount } = useCart();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // Notifications state
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingNotifs, setLoadingNotifs] = useState(false);
  const notifRef = useRef(null);

  // User dropdown state
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const nav = isAdmin ? adminNav : customerNav;
  const profilePath = isAdmin ? '/admin/profile' : '/profile';

  const fetchNotifications = useCallback(async (silent = true) => {
    if (!silent) setLoadingNotifs(true);
    try {
      const { data } = await apiClient.get('/marketing/notifications/my-notifications?limit=20');
      setNotifications(data?.data || []);
      setUnreadCount(Number(data?.unreadCount || 0));
    } catch {
      // ignore background poll failures
    } finally {
      if (!silent) setLoadingNotifs(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications(true);
    const interval = setInterval(() => fetchNotifications(true), 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Outside click handler for dropdowns
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleNotifDropdown = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setUserMenuOpen(false);
    if (next) fetchNotifications(false);
  };

  const handleMarkAsRead = async (notif) => {
    try {
      if (!notif.isRead) {
        await apiClient.patch(`/marketing/notifications/${notif.id}/read`);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }
    } catch {
      // continue navigation anyway
    }
    setNotifOpen(false);

    // Smart navigation based on notification type
    if (notif.type === 'PAYMENT') {
      navigate(isAdmin ? '/admin/payments' : '/payments');
    } else if (notif.type === 'STOCK_ALERT' && isAdmin) {
      navigate('/admin/inventory');
    } else if (notif.type === 'DELIVERY' && isAdmin) {
      navigate('/admin/delivery');
    } else if (notif.type === 'ORDER_STATUS' || notif.type === 'ALTERATION') {
      navigate(isAdmin ? '/admin/orders' : '/orders');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.post('/marketing/notifications/mark-all-read');
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
      toast.success('All notifications marked as read');
    } catch {
      toast.error('Failed to mark notifications as read');
    }
  };

  const handleLogout = () => {
    setUserMenuOpen(false);
    logout();
    navigate('/');
  };

  const displayName =
    user?.name || (user?.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'User');

  const SidebarContent = ({ mobile = false }) => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className={clsx('flex items-center gap-3 px-4 py-5 border-b border-slate-800/80', sidebarOpen || mobile ? '' : 'justify-center')}>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-amber-500 to-amber-300 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/25">
          <Scissors className="w-4.5 h-4.5 text-slate-950 stroke-[2.5]" />
        </div>
        {(sidebarOpen || mobile) && (
          <div className="min-w-0">
            <div className="text-sm font-bold text-amber-100 truncate">TSMS Boutique</div>
            <div className="text-xs text-slate-500 truncate">{isAdmin ? 'Admin Portal' : 'Customer Portal'}</div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 scrollbar-thin scrollbar-thumb-slate-700">
        {nav.map(item => (
          <NavItem
            key={item.href}
            item={item}
            collapsed={!sidebarOpen && !mobile}
            onNavigate={() => mobile && setMobileOpen(false)}
          />
        ))}
      </nav>

      {/* User */}
      <div className="px-3 py-4 border-t border-slate-800/80">
        <div className={clsx('flex items-center gap-3 px-2 py-2 rounded-xl bg-slate-800/50', !sidebarOpen && !mobile && 'justify-center')}>
          <Link
            to={profilePath}
            onClick={() => mobile && setMobileOpen(false)}
            className="flex items-center gap-3 flex-1 min-w-0 group"
            title="Profile Settings"
          >
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-amber-500/30 to-amber-300/20 border border-amber-500/20 flex items-center justify-center shrink-0 group-hover:border-amber-400/50 transition-colors">
              <span className="text-xs font-bold text-amber-300">{displayName[0]?.toUpperCase()}</span>
            </div>
            {(sidebarOpen || mobile) && (
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-slate-200 truncate group-hover:text-amber-300 transition-colors">
                  {displayName}
                </div>
                <div className="text-xs text-slate-500 truncate">{user?.email}</div>
              </div>
            )}
          </Link>
          <button
            onClick={handleLogout}
            title="Logout"
            className="text-slate-500 hover:text-red-400 transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-screen bg-slate-900 overflow-hidden">
      {/* Desktop Sidebar */}
      <aside className={clsx(
        'hidden lg:flex flex-col bg-slate-900 border-r border-slate-800/80 transition-all duration-300 shrink-0 relative',
        sidebarOpen ? 'w-56' : 'w-16'
      )}>
        <SidebarContent />
        <button
          onClick={() => setSidebarOpen(p => !p)}
          className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-full bg-slate-800 border border-slate-700 rounded-r-lg p-1 text-slate-400 hover:text-amber-400 transition-colors z-10"
        >
          {sidebarOpen ? <X className="w-3 h-3" /> : <Menu className="w-3 h-3" />}
        </button>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm" onClick={() => setMobileOpen(false)} />
          <aside className="relative w-64 h-full bg-slate-900 border-r border-slate-800/80">
            <SidebarContent mobile />
          </aside>
        </div>
      )}

      {/* Main Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar */}
        <header className="h-14 bg-slate-900/80 border-b border-slate-800/80 backdrop-blur-md flex items-center justify-between px-4 shrink-0 relative z-30">
          <button
            onClick={() => setMobileOpen(true)}
            className="lg:hidden text-slate-400 hover:text-slate-100 transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          <div className="flex-1" />
          <div className="flex items-center gap-2.5">
            {!isAdmin && (
              <button
                onClick={openCart}
                className="relative text-slate-300 hover:text-amber-300 transition-colors p-2 rounded-xl hover:bg-slate-800 flex items-center gap-1.5"
                title="Bespoke Order Cart"
              >
                <ShoppingBag className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-semibold hidden sm:inline">Cart</span>
                {cartCount > 0 && (
                  <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[11px] font-extrabold flex items-center justify-center shadow-md shadow-amber-400/40">
                    {cartCount}
                  </span>
                )}
              </button>
            )}

            {/* Notification Bell + Dropdown */}
            <div className="relative" ref={notifRef}>
              <button
                type="button"
                onClick={toggleNotifDropdown}
                className={clsx(
                  'relative transition-colors p-2 rounded-xl hover:bg-slate-800',
                  notifOpen ? 'bg-slate-800 text-amber-300' : 'text-slate-400 hover:text-slate-100'
                )}
                title="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-slate-800 border border-slate-700/80 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-700/60 flex items-center justify-between bg-slate-900/60">
                    <div className="flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-400" />
                      <span className="text-sm font-semibold text-slate-100">Notifications</span>
                      {unreadCount > 0 && (
                        <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                          {unreadCount} new
                        </span>
                      )}
                    </div>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-[11px] text-amber-400 hover:text-amber-300 flex items-center gap-1 font-medium"
                      >
                        <CheckCheck className="w-3.5 h-3.5" /> Mark all read
                      </button>
                    )}
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-700/40">
                    {loadingNotifs ? (
                      <div className="py-8 text-center text-xs text-slate-400">Loading notifications...</div>
                    ) : notifications.length === 0 ? (
                      <div className="py-10 px-4 text-center">
                        <Bell className="w-7 h-7 text-slate-600 mx-auto mb-2" />
                        <div className="text-xs font-medium text-slate-400">No notifications yet</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Updates on orders &amp; payments will appear here
                        </div>
                      </div>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => handleMarkAsRead(n)}
                          className={clsx(
                            'w-full text-left px-4 py-3 hover:bg-slate-700/40 transition-colors flex items-start gap-3',
                            !n.isRead && 'bg-amber-500/5'
                          )}
                        >
                          <div
                            className={clsx(
                              'w-2 h-2 rounded-full mt-1.5 shrink-0',
                              !n.isRead ? 'bg-amber-400' : 'bg-slate-600'
                            )}
                          />
                          <div className="flex-1 min-w-0">
                            <div className={clsx('text-xs font-semibold', !n.isRead ? 'text-slate-100' : 'text-slate-300')}>
                              {n.title}
                            </div>
                            <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">{n.message}</div>
                            <div className="text-[10px] text-slate-500 mt-1">
                              {new Date(n.createdAt).toLocaleString('en-IN')}
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Dropdown */}
            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 text-slate-300 hover:text-slate-100 text-sm px-2 py-1.5 rounded-xl hover:bg-slate-800 transition-colors"
                title="Account & Profile"
              >
                <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/20 flex items-center justify-center">
                  <span className="text-xs font-bold text-amber-300">{displayName[0]?.toUpperCase()}</span>
                </div>
                <span className="hidden sm:block font-medium">{displayName}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-800 border border-slate-700/80 shadow-2xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-slate-700/60 bg-slate-900/60">
                    <div className="text-xs font-semibold text-slate-100 truncate">{displayName}</div>
                    <div className="text-[11px] text-slate-400 truncate mt-0.5">{user?.email}</div>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate(profilePath);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 hover:bg-slate-700/60 hover:text-amber-300 transition-colors"
                    >
                      <User className="w-4 h-4 text-amber-400" />
                      <span>Update Profile &amp; Password</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-red-400 hover:bg-red-500/10 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
