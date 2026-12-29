import { Router } from 'express'
import {
  checkHeroId,
  getSiteSettings,
  resetHeroVideo,
  resetProductHero,
  uploadHeroVideo,
  uploadProductHero,
} from '../controllers/siteSettingsController.js'
import { requireAdmin } from '../middleware/auth.js'

const router = Router()

router.get('/', getSiteSettings)

// Uploads send the file itself as the request body, with its name in the X-File-Name header
router.post('/hero-video/upload', requireAdmin, uploadHeroVideo)
router.delete('/hero-video', requireAdmin, resetHeroVideo)
router.post('/product-heroes/:id/upload', requireAdmin, checkHeroId, uploadProductHero)
router.delete('/product-heroes/:id', requireAdmin, checkHeroId, resetProductHero)

export default router
