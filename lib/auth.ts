import { createClient } from '@supabase/supabase-js'
import { createHash } from 'crypto'

export const adminDb = () => createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

/** Resolve the caller from "Authorization: Bearer <x>": a Supabase session JWT (the web app) or a "kk_" phone token (Shortcut / share target). */
export async function userFromBearer(header: string | null) {
  const token = header?.replace(/^Bearer\s+/i, '')
  if (!token) return null
  const sb = adminDb()
  if (token.startsWith('kk_')) {
    const hash = createHash('sha256').update(token).digest('hex')
    const { data } = await sb.from('api_tokens').select('user_id').eq('token_hash', hash).maybeSingle()
    return data ? (data.user_id as string) : null
  }
  const { data } = await sb.auth.getUser(token)
  return data.user?.id ?? null
}
