import type { SupabaseClient } from '@supabase/supabase-js'

type AuthClient = Pick<SupabaseClient, 'auth'>

export async function signUp(client: AuthClient, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signUp({ email, password })
  if (error) throw error
}

export async function signIn(client: AuthClient, email: string, password: string): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw error
}

export async function signOut(client: AuthClient): Promise<void> {
  const { error } = await client.auth.signOut()
  if (error) throw error
}
