"use client";

import {
  useCallback,
  useEffect,
  type ReactNode,
} from "react";
import { api } from "@/api";
import type { BasketLine, Customer, Manager } from "@/api/types";
import {
  authRestored,
  customerSignedIn,
  customerSignedOut,
  managerSignedIn,
  managerSignedOut,
} from "@/store/authSlice";
import {
  basketCleared,
  basketItemAdded,
  basketItemRemoved,
  basketQuantitySet,
  basketRestored,
} from "@/store/basketSlice";
import { useAppDispatch, useAppSelector } from "@/store/hooks";

interface AuthContextValue {
  customer: Customer | null;
  manager: Manager | null;
  ready: boolean;
  signInCustomer(email: string, password: string): Promise<void>;
  createCustomer(name: string, email: string, phone: string, password: string): Promise<void>;
  signOutCustomer(): Promise<void>;
  signInManager(email: string, password: string): Promise<void>;
  signOutManager(): Promise<void>;
}

interface BasketContextValue {
  items: BasketLine[];
  count: number;
  add(mealId: string, quantity?: number): void;
  setQuantity(mealId: string, quantity: number): void;
  remove(mealId: string): void;
  clear(): void;
}

export function AppStateProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const basketItems = useAppSelector((state) => state.basket.items);
  const basketHydrated = useAppSelector((state) => state.basket.hydrated);
  useEffect(() => {
    let active = true;
    Promise.all([api.getCurrentUser(), api.getCurrentManager()])
      .then(([signedInCustomer, signedInManager]) => {
        if (!active) return;
        dispatch(authRestored({ customer: signedInCustomer, manager: signedInManager }));
      })
      .catch(() => {
        if (!active) return;
        dispatch(authRestored({ customer: null, manager: null }));
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    let active = true;
    api.getBasket()
      .then((basket) => {
        if (active) dispatch(basketRestored(basket));
      })
      .catch(() => {
        if (active) dispatch(basketRestored([]));
      });
    return () => {
      active = false;
    };
  }, [dispatch]);

  useEffect(() => {
    if (basketHydrated) window.localStorage.setItem("foodie-basket", JSON.stringify(basketItems));
  }, [basketHydrated, basketItems]);
  return children;
}

export function useAuth(): AuthContextValue {
  const dispatch = useAppDispatch();
  const customer = useAppSelector((state) => state.auth.customer);
  const manager = useAppSelector((state) => state.auth.manager);
  const ready = useAppSelector((state) => state.auth.ready);
  const signInCustomer = useCallback(async (email: string, password: string) => {
    dispatch(customerSignedIn(await api.loginCustomer({ email, password })));
  }, [dispatch]);
  const createCustomer = useCallback(async (
    name: string,
    email: string,
    phone: string,
    password: string,
  ) => {
    dispatch(customerSignedIn(await api.registerCustomer({ name, email, phone, password })));
  }, [dispatch]);
  const signOutCustomer = useCallback(async () => {
    await api.logoutCustomer();
    dispatch(customerSignedOut());
  }, [dispatch]);
  const signInManager = useCallback(async (email: string, password: string) => {
    dispatch(managerSignedIn(await api.loginManager({ email, password })));
  }, [dispatch]);
  const signOutManager = useCallback(async () => {
    await api.logoutManager();
    dispatch(managerSignedOut());
  }, [dispatch]);

  return {
    customer,
    manager,
    ready,
    signInCustomer,
    createCustomer,
    signOutCustomer,
    signInManager,
    signOutManager,
  };
}

export function useBasket(): BasketContextValue {
  const dispatch = useAppDispatch();
  const items = useAppSelector((state) => state.basket.items);
  const add = useCallback((mealId: string, quantity = 1) => {
    dispatch(basketItemAdded({ mealId, quantity }));
  }, [dispatch]);
  const setQuantity = useCallback((mealId: string, quantity: number) => {
    dispatch(basketQuantitySet({ mealId, quantity }));
  }, [dispatch]);
  const remove = useCallback((mealId: string) => {
    dispatch(basketItemRemoved(mealId));
  }, [dispatch]);
  const clear = useCallback(() => dispatch(basketCleared()), [dispatch]);
  const count = items.reduce((total, item) => total + item.quantity, 0);
  return { items, count, add, setQuantity, remove, clear };
}
