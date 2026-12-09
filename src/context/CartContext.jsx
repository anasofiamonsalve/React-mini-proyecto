
import { createContext, useContext, useEffect, useState } from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "dulce_encanto_cart";

const readCart = () => {
  try {
    const savedCart = localStorage.getItem(STORAGE_KEY);
    const parsedCart = savedCart ? JSON.parse(savedCart) : [];
    return Array.isArray(parsedCart) ? parsedCart : [];
  } catch {
    return [];
  }
};

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(readCart);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems));
    } catch (error) {
      console.error("No fue posible guardar el carrito:", error);
    }
  }, [cartItems]);

  const addToCart = (product) => {
    if (!product?.id) {
      return { ok: false, message: "No fue posible identificar el producto." };
    }

    if (product.availability === "out_of_stock") {
      return { ok: false, message: "Este producto está agotado." };
    }

    const price = Number(product.price);

    if (!Number.isFinite(price) || price < 0) {
      return { ok: false, message: "El precio del producto no es válido." };
    }

    setCartItems((currentItems) => {
      const existing = currentItems.find(
        (item) => String(item.id) === String(product.id)
      );

      if (existing) {
        return currentItems.map((item) =>
          String(item.id) === String(product.id)
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }

      return [
        ...currentItems,
        {
          id: product.id,
          name: product.name || "Producto",
          price,
          imageKey: product.imageKey || "",
          category: product.category || "",
          quantity: 1,
        },
      ];
    });

    return { ok: true, message: "Producto agregado al carrito." };
  };

  const updateQuantity = (productId, quantity) => {
    const safeQuantity = Math.max(1, Math.floor(Number(quantity) || 1));

    setCartItems((currentItems) =>
      currentItems.map((item) =>
        String(item.id) === String(productId)
          ? { ...item, quantity: safeQuantity }
          : item
      )
    );
  };

  const removeFromCart = (productId) => {
    setCartItems((currentItems) =>
      currentItems.filter((item) => String(item.id) !== String(productId))
    );
  };

  const clearCart = () => setCartItems([]);

  const totalItems = cartItems.reduce(
    (total, item) => total + item.quantity,
    0
  );

  const subtotal = cartItems.reduce(
    (total, item) => total + item.price * item.quantity,
    0
  );

  const value = {
    cartItems,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItems,
    subtotal,
    total: subtotal,
  };

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);

  if (!context) {
    throw new Error("useCart debe utilizarse dentro de CartProvider.");
  }

  return context;
};
