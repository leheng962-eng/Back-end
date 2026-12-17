import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { HttpError } from '../utils/HttpError.js'

const email = z.string().trim().toLowerCase().pipe(z.email('Enter a valid email address.'))

// Public sign-up has no "role" field on purpose: nobody can register as an admin.
export const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name.').max(80),
  email,
  phone: z.string().trim().regex(/^[0-9+\-\s]{8,20}$/, 'Enter a valid phone number.'),
  password: z
    .string()
    .min(8, 'Use at least 8 characters.')
    .max(72, 'Use at most 72 characters.')
    .regex(/[A-Za-z]/, 'Include at least one letter.')
    .regex(/[0-9]/, 'Include at least one number.'),
})

export const loginSchema = z.object({ email, password: z.string().min(1, 'Enter your password.') })

// Never send passwordHash to the browser.
const publicUser = ({ id, fullName, email, role }) => ({ id, fullName, email, role })

const signToken = (user) =>
  jwt.sign({ role: user.role }, env.jwtSecret, { subject: String(user.id), expiresIn: env.jwtExpiresIn })

export async function register(req, res) {
  const { fullName, email, phone, password } = req.body
  if (await prisma.user.findUnique({ where: { email } })) {
    throw new HttpError(409, 'An account with this email already exists.', { email: 'Already registered.' })
  }
  const passwordHash = await bcrypt.hash(password, 12)
  // Creates the login and the member profile together (both or neither).
  const user = await prisma.user.create({
    data: { fullName, email, passwordHash, member: { create: { phone } } },
  })
  res.status(201).json({ token: signToken(user), user: publicUser(user) })
}

export async function login(req, res) {
  const user = await prisma.user.findUnique({ where: { email: req.body.email } })
  const ok = user && (await bcrypt.compare(req.body.password, user.passwordHash))
  // Same message for both cases, so attackers cannot discover which emails exist.
  if (!ok || !user.isActive) throw new HttpError(401, 'Email or password is incorrect.')
  res.json({ token: signToken(user), user: publicUser(user) })
}

export const me = (req, res) => res.json({ user: publicUser(req.user) })
