import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

// Must be a folder that survives restarts and deploys, otherwise uploaded pictures and videos are lost
export const UPLOAD_DIR = path.resolve(root, process.env.UPLOAD_DIR || 'uploads')

fs.mkdirSync(UPLOAD_DIR, { recursive: true })
