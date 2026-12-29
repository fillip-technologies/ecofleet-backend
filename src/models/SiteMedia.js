import { query, transaction } from '../config/db.js'

export const HERO_VIDEO = 'hero-video'
const PRODUCT = 'product/'
export const productSlot = (id) => PRODUCT + id

const DEFAULT_MEDIA = { source: 'default', url: '' }

const toMedia = (row) => ({
  source: 'upload',
  url: `/uploads/${row.filename}`,
  filename: row.filename,
  originalName: row.original_name,
  mimeType: row.mime_type,
  size: row.size,
  updatedAt: row.updated_at,
})

// The shape the website and the admin panel read
export async function loadSiteSettings() {
  const settings = { heroVideo: DEFAULT_MEDIA, productHeroImages: {} }
  for (const row of await query('SELECT * FROM site_media')) {
    if (row.slot === HERO_VIDEO) settings.heroVideo = toMedia(row)
    else if (row.slot.startsWith(PRODUCT)) settings.productHeroImages[row.slot.slice(PRODUCT.length)] = toMedia(row)
  }
  return settings
}

// Both return the name of the file that is no longer used, if there was one
export const setMedia = (slot, media) =>
  transaction(async (run) => {
    const [old] = await run('SELECT filename FROM site_media WHERE slot = ? FOR UPDATE', [slot])
    await run(
      `INSERT INTO site_media (slot, filename, original_name, mime_type, size, updated_at) VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE filename = VALUES(filename), original_name = VALUES(original_name),
         mime_type = VALUES(mime_type), size = VALUES(size), updated_at = VALUES(updated_at)`,
      [slot, media.filename, media.originalName, media.mimeType, media.size, new Date()]
    )
    return old?.filename
  })

export const clearMedia = (slot) =>
  transaction(async (run) => {
    const [old] = await run('SELECT filename FROM site_media WHERE slot = ? FOR UPDATE', [slot])
    await run('DELETE FROM site_media WHERE slot = ?', [slot])
    return old?.filename
  })
