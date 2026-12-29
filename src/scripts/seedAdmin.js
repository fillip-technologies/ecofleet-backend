// Creates the admin account (or resets its password if it already exists).
// Usage: set ADMIN_EMAIL / ADMIN_PASSWORD in .env, then `npm run seed:admin`
import 'dotenv/config'
import { closeDB, connectDB } from '../config/db.js'
import { createAdmin, findAdminByEmail, setName, setPassword } from '../models/Admin.js'

const { ADMIN_PASSWORD: password } = process.env
const name = process.env.ADMIN_NAME?.trim() || 'Admin'
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase()

if (!email || !password) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first.')
  process.exit(1)
}
if (password.length < 8) {
  console.error('ADMIN_PASSWORD must be at least 8 characters.')
  process.exit(1)
}

try {
  await connectDB()
  const admin = await findAdminByEmail(email)
  if (admin) {
    await setPassword(admin.id, password)
    await setName(admin.id, name)
    console.log(`Admin ${email} already existed — password reset.`)
  } else {
    await createAdmin({ name, email, password })
    console.log(`Admin ${email} created.`)
  }
} catch (err) {
  console.error('Seeding failed:', err.message)
  process.exitCode = 1
} finally {
  await closeDB()
}
