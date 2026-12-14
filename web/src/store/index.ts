import { configureStore } from '@reduxjs/toolkit';
import { useDispatch, useSelector } from 'react-redux';
import authReducer, { loggedOut } from './authSlice';
import { api } from './api';

export const store = configureStore({
  reducer: {
    auth: authReducer,
    [api.reducerPath]: api.reducer,
  },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

// Clear cached data from the previous user on logout.
store.subscribe(
  (() => {
    let prevToken = store.getState().auth.token;
    return () => {
      const token = store.getState().auth.token;
      if (prevToken && !token) store.dispatch(api.util.resetApiState());
      prevToken = token;
    };
  })(),
);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();
export { loggedOut };
