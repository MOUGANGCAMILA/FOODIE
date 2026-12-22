import { describe, expect, it } from "vitest";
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
import { makeStore } from "@/store/store";

const customer = {
  id: "customer-1",
  name: "Taylor Guest",
  email: "taylor@example.com",
  phone: "555-0100",
};

const manager = {
  id: "manager-1",
  name: "Casey Manager",
  email: "manager@example.com",
  role: "manager" as const,
};

describe("Redux application store", () => {
  it("restores and updates the customer and manager sessions", () => {
    const store = makeStore();
    expect(store.getState().auth).toEqual({ customer: null, manager: null, ready: false });

    store.dispatch(authRestored({ customer, manager }));
    expect(store.getState().auth).toEqual({ customer, manager, ready: true });

    store.dispatch(customerSignedIn({ ...customer, id: "customer-2" }));
    expect(store.getState().auth.customer?.id).toBe("customer-2");
    store.dispatch(customerSignedOut());
    expect(store.getState().auth.customer).toBeNull();
    expect(store.getState().auth.manager).toEqual(manager);

    store.dispatch(managerSignedIn({ ...manager, id: "manager-2" }));
    expect(store.getState().auth.manager?.id).toBe("manager-2");
    store.dispatch(managerSignedOut());
    expect(store.getState().auth.manager).toBeNull();
  });

  it("hydrates, updates, removes and clears basket lines", () => {
    const store = makeStore();
    store.dispatch(basketRestored([{ mealId: "soup", quantity: 1 }]));
    store.dispatch(basketItemAdded({ mealId: "soup", quantity: 2 }));
    store.dispatch(basketItemAdded({ mealId: "pasta" }));
    expect(store.getState().basket).toEqual({
      items: [
        { mealId: "soup", quantity: 3 },
        { mealId: "pasta", quantity: 1 },
      ],
      hydrated: true,
    });

    store.dispatch(basketQuantitySet({ mealId: "soup", quantity: 4 }));
    store.dispatch(basketItemRemoved("pasta"));
    expect(store.getState().basket.items).toEqual([{ mealId: "soup", quantity: 4 }]);

    store.dispatch(basketQuantitySet({ mealId: "soup", quantity: 0 }));
    store.dispatch(basketCleared());
    expect(store.getState().basket.items).toEqual([]);
    expect(store.getState().basket.hydrated).toBe(true);
  });

  it("creates isolated Redux stores for separate application trees", () => {
    const first = makeStore();
    const second = makeStore();
    first.dispatch(basketItemAdded({ mealId: "soup" }));

    expect(first.getState().basket.items).toEqual([{ mealId: "soup", quantity: 1 }]);
    expect(second.getState().basket.items).toEqual([]);
  });
});
