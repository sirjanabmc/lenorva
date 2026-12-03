import { combineReducers } from "@reduxjs/toolkit"
import { authApi } from "../../features/api/authApi"
import authReducer from "../features/authSlice"

const rootReducer = combineReducers({
  auth: authReducer,
  [authApi.reducerPath]: authApi.reducer,
})

export default rootReducer
