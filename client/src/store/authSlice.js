import { createAsyncThunk, createSlice } from "@reduxjs/toolkit"
import {
  getCurrentUser,
  loginAccount,
  registerAccount,
  clearSession,
} from "../lib/auth"

export const login = createAsyncThunk("auth/login", loginAccount)
export const register = createAsyncThunk("auth/register", registerAccount)
export const loadCurrentUser = createAsyncThunk(
  "auth/loadCurrentUser",
  async () => {
    try {
      return await getCurrentUser()
    } catch (error) {
      clearSession()
      throw error
    }
  }
)

function getStoredUser() {
  try {
    const storedUser = localStorage.getItem("learnova_user")
    return storedUser ? JSON.parse(storedUser) : null
  } catch {
    return null
  }
}

const authSlice = createSlice({
  name: "auth",
  initialState: {
    user: getStoredUser(),
    status: localStorage.getItem("learnova_token") ? "loading" : "idle",
  },
  reducers: {
    setUser(state, action) {
      state.user = action.payload
    },
    logout(state) {
      state.user = null
      state.status = "idle"
    },
  },
  extraReducers(builder) {
    builder
      .addCase(login.fulfilled, (state, action) => {
        if (action.payload?.requiresEmailVerification) {
          state.user = null
          state.status = "idle"
        } else {
          state.user = action.payload
          state.status = "succeeded"
        }
      })
      .addCase(register.fulfilled, (state) => {
        state.user = null
        state.status = "idle"
      })
      .addCase(loadCurrentUser.pending, (state) => {
        state.status = "loading"
      })
      .addCase(loadCurrentUser.fulfilled, (state, action) => {
        state.user = action.payload
        state.status = "succeeded"
      })
      .addCase(loadCurrentUser.rejected, (state) => {
        state.user = null
        state.status = "failed"
      })
  },
})

export const { logout, setUser } = authSlice.actions
export default authSlice.reducer
