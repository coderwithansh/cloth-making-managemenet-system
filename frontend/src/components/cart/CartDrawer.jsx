import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import apiClient from '../../api/axiosClient';
import { Button, Input, Spinner, Badge } from '../ui';
import {
  ShoppingBag,
  X,
  Trash2,
  Plus,
  Minus,
  Ruler,
  Truck,
  Store,
  ArrowRight,
  AlertCircle,
  Scissors,
  CheckCircle2,
  MapPin,
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function CartDrawer() {
  const {
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    closeCart,
    removeFromCart,
    updateQuantity,
    updateItemMeasurement,
    updateItemInstructions,
    clearCart,
  } = useCart();

  const { user } = useAuth();
  const navigate = useNavigate();

  // Checkout states
  const [deliveryMode, setDeliveryMode] = useState('STORE_PICKUP'); // 'STORE_PICKUP' | 'HOME_DELIVERY'
  const [deliveryAddressId, setDeliveryAddressId] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Customer data states
  const [profiles, setProfiles] = useState([]);
  const [addresses, setAddresses] = useState([]);
  const [loadingData, setLoadingData] = useState(false);

  // Inline address creation state
  const [showNewAddress, setShowNewAddress] = useState(false);
  const [newAddress, setNewAddress] = useState({
    recipient: '',
    phone: '',
    addressLine1: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const [savingAddress, setSavingAddress] = useState(false);

  // Fetch measurements & addresses when drawer opens & user is authenticated
  useEffect(() => {
    if (!isCartOpen || !user) return;

    let isMounted = true;
    setLoadingData(true);

    Promise.all([
      apiClient.get('/customer-measurements').catch(() => ({ data: { data: { profiles: [] } } })),
      apiClient.get('/addresses').catch(() => ({ data: { data: [] } })),
    ])
      .then(([measRes, addrRes]) => {
        if (!isMounted) return;

        const measList =
          measRes.data?.data?.profiles ||
          (Array.isArray(measRes.data?.data) ? measRes.data.data : []);
        setProfiles(measList.filter((p) => p.isActive));

        const addrList =
          addrRes.data?.data?.addresses ||
          (Array.isArray(measRes.data?.data) ? addrRes.data.data : []);
        setAddresses(addrList);

        if (addrList.length > 0 && !deliveryAddressId) {
          const defaultAddr = addrList.find((a) => a.isDefault) || addrList[0];
          setDeliveryAddressId(defaultAddr.id);
        }

        // Auto-assign measurement profile to cart items if only 1 profile or matching category
        cart.forEach((item) => {
          if (!item.customerMeasurementId && measList.length > 0) {
            // Find profile matching item category
            const match = measList.find(
              (p) =>
                p.template?.categoryId === item.categoryId ||
                p.template?.category?.name?.toLowerCase() === item.category?.toLowerCase()
            );
            if (match) {
              updateItemMeasurement(item.designId, match.id);
            } else if (measList.length === 1) {
              updateItemMeasurement(item.designId, measList[0].id);
            }
          }
        });
      })
      .finally(() => {
        if (isMounted) setLoadingData(false);
      });

    return () => {
      isMounted = false;
    };
  }, [isCartOpen, user]);

  const deliveryCharge = deliveryMode === 'HOME_DELIVERY' ? 100 : 0;
  const grandTotal = cartSubtotal + deliveryCharge;

  // Validation
  const itemsMissingMeasurements = useMemo(() => {
    return cart.filter((item) => !item.customerMeasurementId);
  }, [cart]);

  const canCheckout = useMemo(() => {
    if (!user) return true; // Will prompt to login
    if (cart.length === 0) return false;
    if (itemsMissingMeasurements.length > 0) return false;
    if (deliveryMode === 'HOME_DELIVERY' && !deliveryAddressId) return false;
    return true;
  }, [user, cart, itemsMissingMeasurements, deliveryMode, deliveryAddressId]);

  const handleSaveAddress = async (e) => {
    e.preventDefault();
    if (!newAddress.addressLine1.trim() || !newAddress.city.trim() || !newAddress.phone.trim()) {
      return toast.error('Please fill required address fields');
    }

    setSavingAddress(true);
    try {
      const payload = {
        recipient: newAddress.recipient.trim() || user?.name || `${user?.firstName || ''} ${user?.lastName || ''}`.trim(),
        phone: newAddress.phone.trim(),
        addressLine1: newAddress.addressLine1.trim(),
        city: newAddress.city.trim(),
        state: newAddress.state.trim() || 'State',
        postalCode: newAddress.postalCode.trim() || '400001',
        isDefault: addresses.length === 0,
      };

      const { data } = await apiClient.post('/addresses', payload);
      const created = data.data?.address || data.data;
      setAddresses((prev) => [...prev, created]);
      setDeliveryAddressId(created.id);
      setShowNewAddress(false);
      setNewAddress({ recipient: '', phone: '', addressLine1: '', city: '', state: '', postalCode: '' });
      toast.success('Address added successfully');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save address');
    } finally {
      setSavingAddress(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!user) {
      closeCart();
      navigate('/login', { state: { from: '/catalog' } });
      return;
    }

    if (itemsMissingMeasurements.length > 0) {
      toast.error(`Please select a measurement profile for ${itemsMissingMeasurements[0].name}`);
      return;
    }

    if (deliveryMode === 'HOME_DELIVERY' && !deliveryAddressId) {
      toast.error('Please select or add a delivery address');
      return;
    }

    setSubmitting(true);
    try {
      const orderPayload = {
        deliveryMode,
        ...(deliveryMode === 'HOME_DELIVERY' ? { deliveryAddressId } : {}),
        ...(orderNotes.trim() ? { orderNotes: orderNotes.trim() } : {}),
        items: cart.map((item) => ({
          designId: item.designId,
          quantity: item.quantity,
          customerMeasurementId: item.customerMeasurementId,
          ...(item.customInstructions?.trim() ? { customInstructions: item.customInstructions.trim() } : {}),
        })),
      };

      const { data } = await apiClient.post('/orders', orderPayload);
      const createdOrder = data.data?.order;

      toast.success(
        `🎉 Order #${createdOrder?.orderNumber || ''} placed successfully!`,
        { duration: 5000 }
      );

      clearCart();
      closeCart();
      navigate('/orders');
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.message ||
        'Failed to place order. Please check all details.';
      toast.error(errorMsg);
    } finally {
      setSubmitting(false);
    }
  };

  if (!isCartOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-sm transition-opacity duration-300"
        onClick={closeCart}
      />

      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-lg bg-slate-900 border-l border-slate-800/80 shadow-2xl flex flex-col">
          {/* Header */}
          <div className="px-6 py-5 border-b border-slate-800 flex items-center justify-between bg-slate-950/40">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-500/20 to-amber-300/10 border border-amber-500/20 flex items-center justify-center">
                <ShoppingBag className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <h2 className="text-lg font-serif font-bold text-slate-100">Bespoke Order Cart</h2>
                <p className="text-xs text-slate-400">
                  {cartCount} item{cartCount === 1 ? '' : 's'} tailored to your exact measurements
                </p>
              </div>
            </div>
            <button
              onClick={closeCart}
              className="text-slate-400 hover:text-slate-100 p-2 rounded-xl hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {cart.length === 0 ? (
              <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex items-center justify-center">
                  <Scissors className="w-8 h-8 text-slate-500" />
                </div>
                <div>
                  <h3 className="text-slate-200 font-semibold text-lg">Your cart is empty</h3>
                  <p className="text-slate-500 text-sm mt-1 max-w-xs">
                    Explore our boutique catalog and add handcrafted designs to start your custom stitching order.
                  </p>
                </div>
                <Button
                  onClick={() => {
                    closeCart();
                    navigate('/catalog');
                  }}
                  size="md"
                >
                  Browse Catalog
                </Button>
              </div>
            ) : (
              <>
                {/* Cart Items List */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    <span>Garment Items ({cart.length})</span>
                    <button
                      onClick={clearCart}
                      className="text-red-400 hover:text-red-300 normal-case flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Clear Cart
                    </button>
                  </div>

                  {cart.map((item) => (
                    <div
                      key={item.designId}
                      className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 space-y-3"
                    >
                      <div className="flex gap-3">
                        <div className="w-16 h-16 rounded-lg bg-slate-900 border border-slate-700/60 overflow-hidden shrink-0 flex items-center justify-center">
                          {item.imageUrl ? (
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Scissors className="w-6 h-6 text-slate-600" />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h4 className="font-semibold text-slate-100 text-sm truncate">{item.name}</h4>
                              <p className="text-xs text-amber-400/90">{item.subcategory || item.category}</p>
                            </div>
                            <button
                              onClick={() => removeFromCart(item.designId)}
                              className="text-slate-500 hover:text-red-400 p-1 transition-colors"
                              title="Remove item"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center justify-between mt-2">
                            <span className="font-bold text-amber-300 text-sm">
                              ₹{(item.stitchingPrice * item.quantity).toLocaleString()}
                              {item.quantity > 1 && (
                                <span className="text-xs font-normal text-slate-500 ml-1">
                                  (₹{item.stitchingPrice} ea)
                                </span>
                              )}
                            </span>

                            <div className="flex items-center border border-slate-700 rounded-lg overflow-hidden bg-slate-900/60">
                              <button
                                onClick={() => updateQuantity(item.designId, item.quantity - 1)}
                                className="px-2 py-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-3 text-xs font-semibold text-slate-200">
                                {item.quantity}
                              </span>
                              <button
                                onClick={() => updateQuantity(item.designId, item.quantity + 1)}
                                className="px-2 py-1 text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Measurement profile selector */}
                      <div className="pt-3 border-t border-slate-700/50 space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                            <Ruler className="w-3.5 h-3.5 text-amber-400" />
                            <span>Measurement Profile <span className="text-red-400">*</span></span>
                          </label>
                          {user && (
                            <button
                              type="button"
                              onClick={() => {
                                closeCart();
                                navigate('/measurements');
                              }}
                              className="text-[11px] text-amber-400 hover:underline"
                            >
                              + New Profile
                            </button>
                          )}
                        </div>

                        {user ? (
                          profiles.length === 0 ? (
                            <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 flex items-start gap-2">
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                              <div className="flex-1">
                                <span>No measurement profiles found. Create one to enable bespoke stitching.</span>
                                <button
                                  onClick={() => {
                                    closeCart();
                                    navigate('/measurements');
                                  }}
                                  className="block font-semibold underline mt-1 text-amber-300"
                                >
                                  Create Measurement Profile &rarr;
                                </button>
                              </div>
                            </div>
                          ) : (
                            <select
                              value={item.customerMeasurementId || ''}
                              onChange={(e) => updateItemMeasurement(item.designId, e.target.value)}
                              className={`w-full px-3 py-2 rounded-lg bg-slate-900 border text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-400 ${
                                !item.customerMeasurementId
                                  ? 'border-amber-500/60 bg-amber-500/5'
                                  : 'border-slate-700'
                              }`}
                            >
                              <option value="">Select your measurement profile...</option>
                              {profiles.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.profileName || p.label} ({p.template?.name || p.unit || 'Standard'})
                                </option>
                              ))}
                            </select>
                          )
                        ) : (
                          <div className="text-xs text-slate-400 bg-slate-900/60 p-2 rounded-lg border border-slate-700/60">
                            Sign in to link your saved body measurements.
                          </div>
                        )}

                        <input
                          placeholder="Special tailoring notes (e.g. neck depth, sleeve cut)..."
                          value={item.customInstructions || ''}
                          onChange={(e) => updateItemInstructions(item.designId, e.target.value)}
                          className="w-full px-3 py-1.5 rounded-lg bg-slate-900/60 border border-slate-700/40 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-400/50"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Delivery Mode Section */}
                <div className="space-y-3 pt-4 border-t border-slate-800">
                  <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">
                    Delivery Options
                  </span>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setDeliveryMode('STORE_PICKUP')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        deliveryMode === 'STORE_PICKUP'
                          ? 'border-amber-500 bg-amber-500/10 text-amber-300 shadow-sm shadow-amber-500/20'
                          : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Store className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold text-slate-200">Store Pickup</span>
                      </div>
                      <span className="text-[11px] text-emerald-400 block font-medium">Free</span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">Trial & fitting at boutique</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeliveryMode('HOME_DELIVERY')}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        deliveryMode === 'HOME_DELIVERY'
                          ? 'border-amber-500 bg-amber-500/10 text-amber-300 shadow-sm shadow-amber-500/20'
                          : 'border-slate-800 bg-slate-800/40 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Truck className="w-4 h-4 text-amber-400" />
                        <span className="text-xs font-bold text-slate-200">Home Delivery</span>
                      </div>
                      <span className="text-[11px] text-amber-400 block font-medium">+₹100</span>
                      <span className="text-[10px] text-slate-500 block mt-0.5">Direct to your doorstep</span>
                    </button>
                  </div>

                  {/* Home Delivery Address Selector */}
                  {deliveryMode === 'HOME_DELIVERY' && (
                    <div className="space-y-2 p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/60 mt-2">
                      <div className="flex items-center justify-between">
                        <label className="text-xs font-medium text-slate-300 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-amber-400" />
                          <span>Delivery Address <span className="text-red-400">*</span></span>
                        </label>
                        <button
                          type="button"
                          onClick={() => setShowNewAddress((p) => !p)}
                          className="text-[11px] text-amber-400 hover:underline"
                        >
                          {showNewAddress ? 'Cancel' : '+ Add Address'}
                        </button>
                      </div>

                      {showNewAddress ? (
                        <form onSubmit={handleSaveAddress} className="space-y-2 pt-2">
                          <Input
                            placeholder="Recipient Name"
                            value={newAddress.recipient}
                            onChange={(e) => setNewAddress({ ...newAddress, recipient: e.target.value })}
                            className="!py-1.5 !text-xs"
                          />
                          <Input
                            placeholder="Phone Number *"
                            value={newAddress.phone}
                            onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })}
                            className="!py-1.5 !text-xs"
                          />
                          <Input
                            placeholder="Street Address, House/Flat No. *"
                            value={newAddress.addressLine1}
                            onChange={(e) => setNewAddress({ ...newAddress, addressLine1: e.target.value })}
                            className="!py-1.5 !text-xs"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              placeholder="City *"
                              value={newAddress.city}
                              onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })}
                              className="!py-1.5 !text-xs"
                            />
                            <Input
                              placeholder="PIN Code *"
                              value={newAddress.postalCode}
                              onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })}
                              className="!py-1.5 !text-xs"
                            />
                          </div>
                          <Button size="sm" type="submit" loading={savingAddress} className="w-full !py-1.5 !text-xs">
                            Save & Use Address
                          </Button>
                        </form>
                      ) : addresses.length === 0 ? (
                        <div className="text-xs text-amber-300 py-1">
                          No saved delivery addresses. Click "+ Add Address" above to enter one.
                        </div>
                      ) : (
                        <select
                          value={deliveryAddressId}
                          onChange={(e) => setDeliveryAddressId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-400"
                        >
                          <option value="">Select delivery address...</option>
                          {addresses.map((addr) => (
                            <option key={addr.id} value={addr.id}>
                              {addr.addressLine1}, {addr.city} ({addr.postalCode}) - {addr.phone}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  )}

                  {/* Order notes */}
                  <div className="space-y-1 pt-2">
                    <label className="text-xs font-medium text-slate-400">Order Notes / Delivery Instructions</label>
                    <textarea
                      rows={2}
                      placeholder="e.g. Call before delivery, urgent stitching required..."
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-slate-800/40 border border-slate-700/60 text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none focus:border-amber-400/50 resize-none"
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Footer / Summary */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-slate-800 bg-slate-950/60 space-y-4">
              <div className="space-y-1.5 text-xs text-slate-400">
                <div className="flex justify-between">
                  <span>Garments Stitching Subtotal</span>
                  <span className="text-slate-200 font-medium">₹{cartSubtotal.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery ({deliveryMode === 'STORE_PICKUP' ? 'Store Pickup' : 'Home Delivery'})</span>
                  <span className={deliveryCharge === 0 ? 'text-emerald-400 font-medium' : 'text-slate-200 font-medium'}>
                    {deliveryCharge === 0 ? 'Free' : `₹${deliveryCharge}`}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-bold text-slate-100 pt-2 border-t border-slate-800">
                  <span>Grand Total</span>
                  <span className="text-amber-300 text-base">₹{grandTotal.toLocaleString()}</span>
                </div>
              </div>

              {/* Warning if missing measurements */}
              {user && itemsMissingMeasurements.length > 0 && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>Assign a measurement profile to all items before placing your order.</span>
                </div>
              )}

              <Button
                size="lg"
                className="w-full !py-3.5 text-base flex items-center justify-center gap-2"
                onClick={handlePlaceOrder}
                loading={submitting}
                disabled={!canCheckout || submitting}
              >
                {!user ? (
                  <>Sign In to Place Order <ArrowRight className="w-4 h-4" /></>
                ) : (
                  <>Confirm & Place Order (₹{grandTotal.toLocaleString()}) <ArrowRight className="w-4 h-4" /></>
                )}
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
