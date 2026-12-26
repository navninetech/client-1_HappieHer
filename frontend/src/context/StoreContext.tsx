import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CustomBoxComponentInput } from "../lib/api";

export interface LocalCartItem {
  localId: string;
  productId: string | null;
  isCustomBox: boolean;
  customBoxComponents?: CustomBoxComponentInput[];
  quantity: number;
  giftWrap: boolean;
  giftMessage: string;
}

interface StoreContextValue {
  wishlistIds: string[];
  toggleWishlist: (productId: string) => void;
  removeFromWishlist: (productId: string) => void;
  isWishlisted: (productId: string) => boolean;
  cartItems: LocalCartItem[];
  cartCount: number;
  appliedCoupon: string | null;
  setAppliedCoupon: (code: string | null) => void;
  addToCart: (productId: string, quantity?: number) => void;
  addCustomBoxToCart: (
    components: CustomBoxComponentInput[],
    giftWrap: boolean,
    giftMessage: string
  ) => void;
  updateCartItem: (
    localId: string,
    patch: Partial<Pick<LocalCartItem, "quantity" | "giftWrap" | "giftMessage">>
  ) => void;
  removeCartItem: (localId: string) => void;
  moveWishlistToCart: (productId: string) => void;
  authToken: string | null;
  setAuthToken: (token: string | null) => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

const WISHLIST_KEY = "happiher_wishlist";
const CART_KEY = "happiher_cart_v2";
const COUPON_KEY = "happiher_coupon";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(WISHLIST_KEY) ?? "[]") as string[];
    } catch {
      return [];
    }
  });

  const [cartItems, setCartItems] = useState<LocalCartItem[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY) ?? "[]") as LocalCartItem[];
    } catch {
      return [];
    }
  });

  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(() => {
    return localStorage.getItem(COUPON_KEY);
  });

  const [authToken, setAuthToken] = useState<string | null>(null);

  useEffect(() => {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlistIds));
  }, [wishlistIds]);

  useEffect(() => {
    localStorage.setItem(CART_KEY, JSON.stringify(cartItems));
  }, [cartItems]);

  useEffect(() => {
    if (appliedCoupon) {
      localStorage.setItem(COUPON_KEY, appliedCoupon);
    } else {
      localStorage.removeItem(COUPON_KEY);
    }
  }, [appliedCoupon]);

  const toggleWishlist = (productId: string) => {
    setWishlistIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const removeFromWishlist = (productId: string) => {
    setWishlistIds((prev) => prev.filter((id) => id !== productId));
  };

  const addToCart = (productId: string, quantity = 1) => {
    setCartItems((prev) => {
      const existing = prev.find(
        (item) => !item.isCustomBox && item.productId === productId
      );
      if (existing) {
        return prev.map((item) =>
          item.localId === existing.localId
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          localId: crypto.randomUUID(),
          productId,
          isCustomBox: false,
          quantity,
          giftWrap: false,
          giftMessage: "",
        },
      ];
    });
  };

  const addCustomBoxToCart = (
    components: CustomBoxComponentInput[],
    giftWrap: boolean,
    giftMessage: string
  ) => {
    setCartItems((prev) => [
      ...prev,
      {
        localId: crypto.randomUUID(),
        productId: null,
        isCustomBox: true,
        customBoxComponents: components,
        quantity: 1,
        giftWrap,
        giftMessage,
      },
    ]);
  };

  const updateCartItem = (
    localId: string,
    patch: Partial<Pick<LocalCartItem, "quantity" | "giftWrap" | "giftMessage">>
  ) => {
    setCartItems((prev) =>
      prev.map((item) =>
        item.localId === localId ? { ...item, ...patch } : item
      )
    );
  };

  const removeCartItem = (localId: string) => {
    setCartItems((prev) => prev.filter((item) => item.localId !== localId));
  };

  const moveWishlistToCart = (productId: string) => {
    addToCart(productId, 1);
    removeFromWishlist(productId);
  };

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems]
  );

  return (
    <StoreContext.Provider
      value={{
        wishlistIds,
        toggleWishlist,
        removeFromWishlist,
        isWishlisted: (id) => wishlistIds.includes(id),
        cartItems,
        cartCount,
        appliedCoupon,
        setAppliedCoupon,
        addToCart,
        addCustomBoxToCart,
        updateCartItem,
        removeCartItem,
        moveWishlistToCart,
        authToken,
        setAuthToken,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
