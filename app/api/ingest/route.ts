import { NextRequest, NextResponse, after } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { userFromBearer } from '@/lib/auth'
import { cleanUrl, getCaption, findPlaces, geocode } from '@/lib/extract'

export const maxDuration = 60
const db = () => createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } })

/** POST /api/ingest  { url | text }  Authorization: Bearer <personal token>   -> 202 while the reel is processed */
export async function POST(req: NextRequest) {
  const uid = await userFromBearer(req.headers.get('authorization'))
  if (!uid) return NextResponse.json({ error: 'Sign in again' }, { status: 401 })
  const sb = db()

  const body = await req.json().catch(() => ({}))
  const url = cleanUrl(String(body.url ?? body.text ?? ''))
  if (!url) return NextResponse.json({ error: 'Send an Instagram reel link' }, { status: 400 })

  // simple per-user daily cap to protect LLM + Places costs
  const since = new Date(Date.now() - 864e5).toISOString()
  const { count } = await sb.from('inbox_items').select('id', { count: 'exact', head: true }).eq('user_id', uid).gte('created_at', since)
  if ((count ?? 0) >= 50) return NextResponse.json({ error: 'Daily limit reached' }, { status: 429 })

  await sb.from('sources').upsert({ url }, { onConflict: 'url', ignoreDuplicates: true })
  const { data: src } = await sb.from('sources').select('*').eq('url', url).single()

  // cache hit: another save of this reel already has places
  if (src.status === 'ready' && src.place_ids?.length) {
    await sb.from('inbox_items').insert(src.place_ids.map((pid: string) => ({ user_id: uid, source_id: src.id, place_id: pid, status: 'ready' })))
    return NextResponse.json({ status: 'ready', cached: true })
  }
  const { data: ph } = await sb.from('inbox_items').insert({ user_id: uid, source_id: src.id, status: 'processing' }).select('id').single()
  after(() => processReel(sb, uid, src.id, url, ph!.id))
  return NextResponse.json({ status: 'processing' }, { status: 202 })
}

async function processReel(sb: ReturnType<typeof db>, uid: string, sourceId: string, url: string, placeholderId: string) {
  try {
    const caption = await getCaption(url)
    const found = caption ? await findPlaces(caption) : []
    const ids: string[] = []
    for (const f of found) {
      const g = await geocode(f); if (!g) continue
      const { data: pl } = await sb.from('places').upsert(
        { ...g, name_en: f.name_en, name_zh: g.name_zh ?? f.name_zh, category: f.category }, { onConflict: 'google_place_id' }).select('id').single()
      if (pl) ids.push(pl.id)
    }
    await sb.from('sources').update({ caption, place_ids: ids, status: ids.length ? 'ready' : 'no_place' }).eq('id', sourceId)
    if (ids.length) {
      await sb.from('inbox_items').insert(ids.map(pid => ({ user_id: uid, source_id: sourceId, place_id: pid, status: 'ready' })))
      await sb.from('inbox_items').delete().eq('id', placeholderId)
    } else await sb.from('inbox_items').update({ status: 'no_place' }).eq('id', placeholderId)   // user types the place by hand
  } catch (e) {
    await sb.from('sources').update({ status: 'failed' }).eq('id', sourceId)
    await sb.from('inbox_items').update({ status: 'failed' }).eq('id', placeholderId)
  }
}
