import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { BasketLine } from "@/api/types";
import { updateBasketLine } from "@/lib/order";

interface BasketState {
  items: BasketLine[];
  hydrated: boolean;
}

const initialState: BasketState = {
  items: [],
  hydrated: false,
};

const basketSlice = createSlice({
  name: "basket",
  initialState,
  reducers: {
    basketRestored(state, action: PayloadAction<BasketLine[]>) {
      state.items = action.payload;
      state.hydrated = true;
    },
    basketItemAdded(state, action: PayloadAction<{ mealId: string; quantity?: number }>) {
      state.items = updateBasketLine(
        state.items,
        action.payload.mealId,
        action.payload.quantity ?? 1,
        "add",
      );
    },
    basketQuantitySet(state, action: PayloadAction<{ mealId: string; quantity: number }>) {
      state.items = updateBasketLine(
        state.items,
        action.payload.mealId,
        action.payload.quantity,
        "set",
      );
    },
    basketItemRemoved(state, action: PayloadAction<string>) {
      state.items = state.items.filter((item) => item.mealId !== action.payload);
    },
    basketCleared(state) {
      state.items = [];
    },
  },
});

export const {
  basketRestored,
  basketItemAdded,
  basketQuantitySet,
  basketItemRemoved,
  basketCleared,
} = basketSlice.actions;
export const basketReducer = basketSlice.reducer;
