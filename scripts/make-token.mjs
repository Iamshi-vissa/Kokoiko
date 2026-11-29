// node scripts/make-token.mjs <user-uuid>   -> prints the token ONCE and the SQL to store its hash
import { randomBytes, createHash } from 'crypto'
const uid = process.argv[2]; if (!uid) { console.error('Usage: node scripts/make-token.mjs <user-uuid>'); process.exit(1) }
const token = 'kk_' + randomBytes(32).toString('base64url')
console.log('Token (save it now, it is not stored):', token)
console.log(`insert into api_tokens (user_id, token_hash) values ('${uid}', '${createHash('sha256').update(token).digest('hex')}');`)
