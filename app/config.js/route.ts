/** Serves the public (browser-safe) Supabase settings to public/app.html. Only the anon key goes here. */
export function GET() {
  const KK = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, anon: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY }
  return new Response(`export const KK = ${JSON.stringify(KK)}`, { headers: { 'content-type': 'text/javascript', 'cache-control': 'no-store' } })
}
