import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';

const CartContext = createContext(null);

const CART_STORAGE_KEY = 'tsms_cart';

function getStoredCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function resolveImageUrl(images) {
  if (!images || !images.length) return null;
  const first = images[0];
  const url = typeof first === 'string' ? first : first?.imageUrl;
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return url.startsWith('/') ? `http://localhost:5001${url}` : `http://localhost:5001/${url}`;
}

export function CartProvider({ children }) {
  const [cart, setCart] = useState(getStoredCart);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore quota errors
    }
  }, [cart]);

  const addToCart = useCallback((design) => {
    if (!design || !design.id) return;

    setCart((prev) => {
      const existing = prev.find((item) => item.designId === design.id);
      if (existing) {
        return prev.map((item) =>
          item.designId === design.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      const imageUrl = resolveImageUrl(design.images);
      const newItem = {
        designId: design.id,
        name: design.name,
        sku: design.sku,
        stitchingPrice: Number(design.stitchingPrice || 0),
        estimatedDays: design.estimatedDays || 3,
        category: design.category?.name || 'Custom Garment',
        categoryId: design.categoryId || design.category?.id || null,
        subcategory: design.subcategory?.name || null,
        imageUrl,
        quantity: 1,
        customerMeasurementId: null,
        customInstructions: '',
      };
      return [...prev, newItem];
    });

    toast.success(`${design.name} added to cart`);
  }, []);

  const removeFromCart = useCallback((designId) => {
    setCart((prev) => prev.filter((item) => item.designId !== designId));
  }, []);

  const updateQuantity = useCallback((designId, quantity) => {
    if (quantity <= 0) {
      removeFromCart(designId);
      return;
    }
    setCart((prev) =>
      prev.map((item) =>
        item.designId === designId ? { ...item, quantity } : item
      )
    );
  }, [removeFromCart]);

  const updateItemMeasurement = useCallback((designId, customerMeasurementId) => {
    setCart((prev) =>
      prev.map((item) =>
        item.designId === designId ? { ...item, customerMeasurementId } : item
      )
    );
  }, []);

  const updateItemInstructions = useCallback((designId, customInstructions) => {
    setCart((prev) =>
      prev.map((item) =>
        item.designId === designId ? { ...item, customInstructions } : item
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
    try {
      localStorage.removeItem(CART_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }, []);

  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const cartCount = useMemo(
    () => cart.reduce((sum, item) => sum + (item.quantity || 1), 0),
    [cart]
  );

  const cartSubtotal = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + Number(item.stitchingPrice || 0) * (item.quantity || 1),
        0
      ),
    [cart]
  );

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        cartSubtotal,
        isCartOpen,
        addToCart,
        removeFromCart,
        updateQuantity,
        updateItemMeasurement,
        updateItemInstructions,
        clearCart,
        openCart,
        closeCart,
        toggleCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
