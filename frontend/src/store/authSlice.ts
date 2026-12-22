import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Customer, Manager } from "@/api/types";

interface AuthState {
  customer: Customer | null;
  manager: Manager | null;
  ready: boolean;
}

const initialState: AuthState = {
  customer: null,
  manager: null,
  ready: false,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    authRestored(state, action: PayloadAction<{ customer: Customer | null; manager: Manager | null }>) {
      state.customer = action.payload.customer;
      state.manager = action.payload.manager;
      state.ready = true;
    },
    customerSignedIn(state, action: PayloadAction<Customer>) {
      state.customer = action.payload;
    },
    customerSignedOut(state) {
      state.customer = null;
    },
    managerSignedIn(state, action: PayloadAction<Manager>) {
      state.manager = action.payload;
    },
    managerSignedOut(state) {
      state.manager = null;
    },
  },
});

export const {
  authRestored,
  customerSignedIn,
  customerSignedOut,
  managerSignedIn,
  managerSignedOut,
} = authSlice.actions;
export const authReducer = authSlice.reducer;
