import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { variationLabel } from '../lib/productVariants';

const CartContext = createContext(null);
const KEY = 'novabuy_cart';

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
};

/** API order line for a cart item. Combo items are keyed `combo:<id>` so they never collide with products. */
export const toOrderLine = (i) =>
  i.type === 'combo'
    ? { combo: i.refId, quantity: i.quantity }
    : { product: i.productId || i._id, quantity: i.quantity, ...(i.variationId ? { variation: i.variationId } : {}) };

export function CartProvider({ children }) {
  const [items, setItems] = useState(load);
  const [toast, setToast] = useState(null);
  const timer = useRef();

  useEffect(() => {
    localStorage.setItem(KEY, JSON.stringify(items));
  }, [items]);

  const notify = useCallback((message) => {
    clearTimeout(timer.current);
    setToast(message);
    timer.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const put = useCallback((entry, quantity) => {
    setItems((prev) => {
      const existing = prev.find((i) => i._id === entry._id);
      if (existing) {
        return prev.map((i) =>
          i._id === entry._id ? { ...i, ...entry, quantity: Math.min(entry.stock, i.quantity + quantity) } : i
        );
      }
      return [...prev, { ...entry, quantity: Math.min(entry.stock, quantity) }];
    });
  }, []);

  const add = useCallback(
    (product, quantity = 1, variation = null) => {
      if (product.productType === 'variable' && !variation) {
        notify('Choose product options first');
        return false;
      }
      const variationId = variation?._id ? String(variation._id) : null;
      const attrs = variation?.attributes || {};
      const label = variationLabel(attrs);
      const lineId = variationId ? `${product._id}:${variationId}` : product._id;
      const price = variation ? Number(variation.price) : product.price;
      const stock = variation ? Number(variation.stock) : product.stock ?? 99;
      const image = variation?.image || product.images?.[0];

      put(
        {
          _id: lineId,
          productId: product._id,
          type: 'product',
          slug: product.slug,
          name: label ? `${product.name} (${label})` : product.name,
          variationId,
          variationLabel: label || undefined,
          variationAttributes: attrs,
          price,
          compareAtPrice: variation?.compareAtPrice ?? product.compareAtPrice,
          image,
          brand: product.brand,
          stock,
        },
        quantity
      );
      notify(`${product.name} added to cart`);
      return true;
    },
    [put, notify]
  );

  const addCombo = useCallback(
    (combo, quantity = 1) => {
      put(
        {
          _id: `combo:${combo._id}`,
          type: 'combo',
          refId: combo._id,
          name: combo.name,
          price: combo.price,
          compareAtPrice: combo.regularPrice,
          image: combo.image,
          brand: 'Combo deal',
          stock: combo.maxQuantity ?? 1,
          components: combo.items.map((i) => ({ name: i.product?.name, quantity: i.quantity })),
        },
        quantity
      );
      notify(`${combo.name} added to cart`);
    },
    [put, notify]
  );

  const value = useMemo(() => {
    const count = items.reduce((s, i) => s + i.quantity, 0);
    const subtotal = items.reduce((s, i) => s + i.price * i.quantity, 0);
    return {
      items,
      count,
      subtotal,
      toast,
      notify,
      add,
      addCombo,
      setQuantity: (id, quantity) =>
        setItems((prev) =>
          prev.map((i) => (i._id === id ? { ...i, quantity: Math.max(1, Math.min(i.stock, quantity)) } : i))
        ),
      remove: (id) => setItems((prev) => prev.filter((i) => i._id !== id)),
      clear: () => setItems([]),
    };
  }, [items, toast, notify, add, addCombo]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export const useCart = () => useContext(CartContext);
