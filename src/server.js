import 'dotenv/config'
import app from './app.js'
import { connectDB } from './config/db.js'

const PORT = process.env.PORT || 5050

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is not set. Copy .env.example to .env and fill it in.')
  process.exit(1)
}

try {
  await connectDB()
  const server = app.listen(PORT, () => console.log(`Ecofleet API running on http://localhost:${PORT}`))
  // A 100 MB hero video can take longer than Node's default 5 minutes on a slow connection
  server.requestTimeout = 20 * 60 * 1000
} catch (err) {
  console.error('Failed to start server:', err.message)
  process.exit(1)
}
