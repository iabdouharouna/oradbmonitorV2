import { http } from '../http'
import type { AuthUser, LoginRequest, LoginResponse, LogoutResponse } from '@/types/api'

export async function login(payload: LoginRequest): Promise<LoginResponse> {
  const { data } = await http.post<LoginResponse>('/auth/login', payload)
  return data
}

export async function getCurrentUser(): Promise<AuthUser> {
  const { data } = await http.get<AuthUser>('/auth/me')
  return data
}

export async function logout(): Promise<LogoutResponse> {
  const { data } = await http.post<LogoutResponse>('/auth/logout')
  return data
}
