import { randomBytes, createHmac } from 'node:crypto'
import { db } from '../src/db/index'
import { sessions } from '../src/db/schema'
import { eq } from 'drizzle-orm'

const [arg1, arg2] = process.argv.slice(2)

async function main() {
  if (arg1 === '--delete') {
    await db.delete(sessions).where(eq(sessions.token, arg2!))
    console.log('deleted')
    return
  }
  const token = randomBytes(32).toString('hex')
  await db.insert(sessions).values({
    id: randomBytes(16).toString('hex'),
    token,
    userId: arg1!,
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    createdAt: new Date(),
    updatedAt: new Date(),
  })
  const signature = createHmac('sha256', process.env.BETTER_AUTH_SECRET!).update(token).digest('base64')
  console.log(`${token}.${signature}`)
}

main().catch((e) => { console.error(e); process.exit(1) })
