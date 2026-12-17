// Data the public website may show without logging in.
import { prisma } from '../config/prisma.js'
import { gymDate, toDateOnly } from '../utils/dates.js'

export async function listPlans(req, res) {
  const plans = await prisma.membershipPlan.findMany({
    where: { isActive: true },
    orderBy: { durationMonths: 'asc' },
  })
  res.json(plans.map((p) => ({
    id: p.id, name: p.name, description: p.description,
    durationMonths: p.durationMonths, price: Number(p.price),
  })))
}

export async function todaysClasses(req, res) {
  const today = gymDate()
  const dayOfWeek = toDateOnly(today).getUTCDay()
  const classes = await prisma.fitnessClass.findMany({
    where: { dayOfWeek },
    orderBy: { startTime: 'asc' },
    include: {
      trainer: { select: { fullName: true } },
      _count: { select: { bookings: { where: { classDate: toDateOnly(today), status: { not: 'CANCELLED' } } } } },
    },
  })
  res.json({
    date: today,
    classes: classes.map((c) => ({
      id: c.id, name: c.name, startTime: c.startTime, durationMinutes: c.durationMinutes,
      trainer: c.trainer?.fullName ?? null, spotsLeft: Math.max(0, c.capacity - c._count.bookings),
    })),
  })
}

export async function listTrainers(req, res) {
  res.json(await prisma.trainer.findMany({
    where: { isActive: true },
    select: { id: true, fullName: true, specialty: true, bio: true, photoUrl: true }, // no phone numbers
    orderBy: { fullName: 'asc' },
  }))
}
