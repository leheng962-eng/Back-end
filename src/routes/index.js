import { Router } from 'express'
import rateLimit from 'express-rate-limit'
import { requireAuth, requireRole } from '../middleware/auth.js'
import { validate } from '../middleware/validate.js'
import * as auth from '../controllers/authController.js'
import * as site from '../controllers/publicController.js'
import { getDashboard } from '../controllers/dashboardController.js'

export const router = Router()

// Slows down password guessing: 20 attempts per 15 minutes per IP address.
const authLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { message: 'Too many attempts. Please wait 15 minutes and try again.' },
})

router.get('/health', (req, res) => res.json({ ok: true }))

router.post('/auth/register', authLimit, validate(auth.registerSchema), auth.register)
router.post('/auth/login', authLimit, validate(auth.loginSchema), auth.login)
router.get('/auth/me', requireAuth, auth.me)

router.get('/public/plans', site.listPlans)
router.get('/public/classes/today', site.todaysClasses)
router.get('/public/trainers', site.listTrainers)

router.get('/admin/dashboard', requireAuth, requireRole('ADMIN'), getDashboard)
