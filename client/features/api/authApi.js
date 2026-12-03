import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react"

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api"

export const authApi = createApi({
  reducerPath: "authApi",
  baseQuery: fetchBaseQuery({
    baseUrl: `${API_URL.replace(/\/+$/, "")}/`,
    prepareHeaders(headers) {
      const token = localStorage.getItem("learnova_token")
      if (token) {
        headers.set("Authorization", `Bearer ${token}`)
      }
      return headers
    },
  }),
  endpoints: (builder) => ({
    loginUser: builder.mutation({
      query: ({ emailAddress, password }) => ({
        url: "auth/login",
        method: "POST",
        body: { emailAddress, password },
      }),
    }),
    registerUser: builder.mutation({
      query: ({ firstName, lastName, emailAddress, password }) => ({
        url: "auth/register",
        method: "POST",
        body: { firstName, lastName, emailAddress, password },
      }),
    }),
  }),
})

export const {
  useLoginUserMutation,
  useRegisterUserMutation,
} = authApi
