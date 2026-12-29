import { clearMedia, HERO_VIDEO, loadSiteSettings, productSlot, setMedia } from '../models/SiteMedia.js'
import { removeUpload, saveUpload } from '../services/mediaStorage.js'

// Pages whose hero is a video; every other vehicle or page takes a picture
const VIDEO_HEROES = ['about-hero']
const ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/

async function publish(req, res, slot, kind) {
  const media = await saveUpload(req, kind)
  let oldFile
  try {
    oldFile = await setMedia(slot, media)
  } catch (err) {
    // The new file is already on disk: remove it again if the database can't store it
    await removeUpload(media.filename)
    throw err
  }
  await removeUpload(oldFile)
  res.json(await loadSiteSettings())
}

async function reset(res, slot) {
  await removeUpload(await clearMedia(slot))
  res.json(await loadSiteSettings())
}

export function checkHeroId(req, res, next) {
  const { id } = req.params
  if (id.length > 60 || !ID_PATTERN.test(id)) return res.status(400).json({ message: 'Invalid page or vehicle' })
  next()
}

// GET /api/site-settings  (public)
export async function getSiteSettings(req, res) {
  res.json(await loadSiteSettings())
}

// POST /api/site-settings/hero-video/upload  (admin)
export const uploadHeroVideo = (req, res) => publish(req, res, HERO_VIDEO, 'video')

// DELETE /api/site-settings/hero-video  (admin)
export const resetHeroVideo = (req, res) => reset(res, HERO_VIDEO)

// POST /api/site-settings/product-heroes/:id/upload  (admin)
export const uploadProductHero = (req, res) =>
  publish(req, res, productSlot(req.params.id), VIDEO_HEROES.includes(req.params.id) ? 'video' : 'image')

// DELETE /api/site-settings/product-heroes/:id  (admin)
export const resetProductHero = (req, res) => reset(res, productSlot(req.params.id))
