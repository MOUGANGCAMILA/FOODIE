import { configureStore } from "@reduxjs/toolkit";
import { authReducer } from "@/store/authSlice";
import { basketReducer } from "@/store/basketSlice";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      basket: basketReducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
