import test from 'node:test'
import assert from 'node:assert/strict'
import { signIn, signOut, signUp } from '../src/lib/auth.ts'

function fakeClient(result) {
  const calls = []
  return {
    calls,
    auth: {
      signUp: async (credentials) => { calls.push(['signUp', credentials]); return result },
      signInWithPassword: async (credentials) => { calls.push(['signInWithPassword', credentials]); return result },
      signOut: async () => { calls.push(['signOut']); return result },
    },
  }
}

test('signUp sends the supplied credentials and surfaces Supabase errors', async () => {
  const client = fakeClient({ error: null })
  await signUp(client, 'user@example.test', 'secret123')
  assert.deepEqual(client.calls, [['signUp', { email: 'user@example.test', password: 'secret123' }]])

  const failure = new Error('signup failed')
  await assert.rejects(signUp(fakeClient({ error: failure }), 'user@example.test', 'secret123'), failure)
})

test('signIn sends credentials and surfaces invalid-login errors', async () => {
  const client = fakeClient({ error: null })
  await signIn(client, 'user@example.test', 'secret123')
  assert.deepEqual(client.calls, [['signInWithPassword', { email: 'user@example.test', password: 'secret123' }]])

  const failure = new Error('invalid credentials')
  await assert.rejects(signIn(fakeClient({ error: failure }), 'user@example.test', 'wrong'), failure)
})

test('signOut calls Supabase and surfaces session errors', async () => {
  const client = fakeClient({ error: null })
  await signOut(client)
  assert.deepEqual(client.calls, [['signOut']])

  const failure = new Error('signout failed')
  await assert.rejects(signOut(fakeClient({ error: failure })), failure)
})
