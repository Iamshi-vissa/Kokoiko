import { NextRequest, NextResponse } from 'next/server'
import { randomBytes, createHash } from 'crypto'
import { adminDb, userFromBearer } from '@/lib/auth'

/** POST /api/token  (Bearer = signed-in session)  -> { token } shown once. Only the hash is stored. Max 5 per user. */
export async function POST(req: NextRequest) {
  const uid = await userFromBearer(req.headers.get('authorization'))
  if (!uid) return NextResponse.json({ error: 'Sign in first' }, { status: 401 })
  const sb = adminDb()
  const { count } = await sb.from('api_tokens').select('id', { count: 'exact', head: true }).eq('user_id', uid)
  if ((count ?? 0) >= 5) return NextResponse.json({ error: 'Token limit reached' }, { status: 429 })
  const token = 'kk_' + randomBytes(32).toString('base64url')
  const { error } = await sb.from('api_tokens').insert({ user_id: uid, token_hash: createHash('sha256').update(token).digest('hex') })
  if (error) return NextResponse.json({ error: 'Could not create token' }, { status: 500 })
  return NextResponse.json({ token })
}
