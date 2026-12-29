import { randomUUID } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { open, rename, unlink } from 'node:fs/promises'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { UPLOAD_DIR } from '../config/uploads.js'

const MB = 1024 * 1024

// Same limits and formats as the admin panel (ProductHeroes.jsx and HeroVideo.jsx)
const RULES = {
  image: {
    maxMb: 15,
    types: { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif' },
    message: 'Unsupported image format. Please upload a JPG, PNG, WebP or AVIF image.',
  },
  video: {
    maxMb: 100,
    types: { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/ogg': 'ogv', 'video/quicktime': 'mov' },
    message: 'Unsupported video format. Please upload an MP4, WebM, MOV or OGG video.',
  },
}

const text = (buf, start, end) => buf.toString('latin1', start, end)
const isMp4Box = (b) => ['ftyp', 'moov', 'mdat', 'wide', 'free', 'skip'].includes(text(b, 4, 8))

// The first bytes must match the claimed type, so other files can't be uploaded under a picture's name
const SIGNATURES = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) => text(b, 0, 8) === '\x89PNG\r\n\x1a\n',
  'image/webp': (b) => text(b, 0, 4) === 'RIFF' && text(b, 8, 12) === 'WEBP',
  'image/avif': (b) => text(b, 4, 8) === 'ftyp' && /avif|avis|mif1/.test(text(b, 8, 32)),
  'video/mp4': isMp4Box,
  'video/quicktime': isMp4Box,
  'video/webm': (b) => b.readUInt32BE(0) === 0x1a45dfa3,
  'video/ogg': (b) => text(b, 0, 4) === 'OggS',
}

const httpError = (status, message) => Object.assign(new Error(message), { status })

function originalName(req) {
  const raw = String(req.headers['x-file-name'] || '')
  let name = raw
  try { name = decodeURIComponent(raw) } catch { /* keep as sent */ }
  return path.basename(name.replaceAll('\\', '/')).slice(0, 200)
}

// Saves a file sent as the raw request body and returns its details.
// kind: 'image' or 'video'
export async function saveUpload(req, kind) {
  const rule = RULES[kind]
  const limit = rule.maxMb * MB
  const tooLarge = () => httpError(413, `File exceeds the ${rule.maxMb} MB limit.`)

  const mimeType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase()
  const type = mimeType === 'image/jpg' ? 'image/jpeg' : mimeType
  const ext = Object.hasOwn(rule.types, type) ? rule.types[type] : null
  if (!ext) throw httpError(415, rule.message)
  if (Number(req.headers['content-length']) > limit) throw tooLarge()

  const filename = `${randomUUID()}.${ext}`
  const target = path.join(UPLOAD_DIR, filename)
  const partial = `${target}.part`

  let size = 0
  const counter = new Transform({
    transform(chunk, _encoding, done) {
      size += chunk.length
      done(size > limit ? tooLarge() : null, chunk)
    },
  })

  try {
    await pipeline(req, counter, createWriteStream(partial, { flags: 'wx' }))

    const head = Buffer.alloc(32)
    const file = await open(partial, 'r')
    try { await file.read(head, 0, 32, 0) } finally { await file.close() }
    if (size < 32 || !SIGNATURES[type](head)) throw httpError(415, rule.message)

    await rename(partial, target)
  } catch (err) {
    await unlink(partial).catch(() => {})
    throw err
  }

  return {
    filename,
    originalName: originalName(req),
    mimeType: type,
    size,
  }
}

export async function removeUpload(filename) {
  if (!filename) return
  await unlink(path.join(UPLOAD_DIR, path.basename(filename))).catch((err) => {
    if (err.code !== 'ENOENT') console.error('Could not delete an old upload:', err.message)
  })
}
