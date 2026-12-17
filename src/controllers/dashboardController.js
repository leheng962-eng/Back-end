// All the numbers on the admin dashboard, in one request.
import { prisma } from '../config/prisma.js'
import { env } from '../config/env.js'
import { gymDate, toDateOnly, addDays, startOfGymDay } from '../utils/dates.js'

/** The last six months as ["2026-07", ..., "2026-12"]. */
function lastSixMonths(today) {
  const [year, month] = today.split('-').map(Number)
  return Array.from({ length: 6 }, (_, i) =>
    new Date(Date.UTC(year, month - 6 + i, 1)).toISOString().slice(0, 7))
}

async function monthlyRevenue(today) {
  const months = lastSixMonths(today)
  const payments = await prisma.payment.findMany({
    where: { status: 'PAID', paidAt: { gte: startOfGymDay(`${months[0]}-01`) } },
    select: { amount: true, paidAt: true },
  })
  const totals = Object.fromEntries(months.map((m) => [m, 0]))
  for (const p of payments) {
    const key = gymDate(p.paidAt).slice(0, 7)
    if (key in totals) totals[key] += Number(p.amount)
  }
  return months.map((month) => ({ month, total: totals[month] }))
}

/** Newest sign-ups, payments and check-ins, merged into one list. */
async function recentActivities() {
  const withName = { member: { include: { user: { select: { fullName: true } } } } }
  const [members, payments, visits] = await Promise.all([
    prisma.member.findMany({ take: 6, orderBy: { createdAt: 'desc' }, include: { user: true } }),
    prisma.payment.findMany({ take: 6, where: { status: 'PAID' }, orderBy: { paidAt: 'desc' }, include: withName }),
    prisma.attendance.findMany({ take: 6, orderBy: { checkInAt: 'desc' }, include: withName }),
  ])
  return [
    ...members.map((m) => ({ type: 'member', name: m.user.fullName, text: 'joined the gym', at: m.createdAt })),
    ...payments.map((p) => ({ type: 'payment', name: p.member.user.fullName, text: 'made a payment', amount: Number(p.amount), at: p.paidAt })),
    ...visits.map((v) => ({ type: 'checkin', name: v.member.user.fullName, text: 'checked in', at: v.checkInAt })),
  ].sort((a, b) => b.at - a.at).slice(0, 8)
}

export async function getDashboard(req, res) {
  const today = gymDate()
  const day = toDateOnly(today)

  // A membership "covers today" if today is between its start and end dates.
  const current = { status: 'ACTIVE', startDate: { lte: day }, endDate: { gte: day } }
  const notExpired = { status: 'ACTIVE', endDate: { gte: day } }

  const [totalMembers, activeMembers, expiredMembers, revenue, todaysAttendance, inGymNow, expiringSoon, revenueByMonth, activities] =
    await Promise.all([
      prisma.member.count(),
      prisma.member.count({ where: { memberships: { some: current } } }),
      // Had a membership before, and has nothing current or upcoming.
      prisma.member.count({
        where: { AND: [{ memberships: { some: { endDate: { lt: day } } } }, { memberships: { none: notExpired } }] },
      }),
      prisma.payment.aggregate({ _sum: { amount: true }, where: { status: 'PAID' } }),
      prisma.attendance.count({ where: { checkInAt: { gte: startOfGymDay(today) } } }),
      prisma.attendance.count({ where: { checkInAt: { gte: startOfGymDay(today) }, checkOutAt: null } }),
      prisma.membership.findMany({
        where: {
          status: 'ACTIVE',
          endDate: { gte: day, lte: toDateOnly(addDays(today, 14)) },
          // Skip members who have already renewed.
          member: { memberships: { none: { status: 'ACTIVE', endDate: { gt: toDateOnly(addDays(today, 14)) } } } },
        },
        orderBy: { endDate: 'asc' },
        take: 6,
        include: { plan: true, member: { include: { user: { select: { fullName: true } } } } },
      }),
      monthlyRevenue(today),
      recentActivities(),
    ])

  res.json({
    today,
    timezone: env.timezone,
    stats: {
      totalMembers, activeMembers, expiredMembers,
      totalRevenue: Number(revenue._sum.amount ?? 0),
      todaysAttendance, inGymNow,
    },
    revenueByMonth,
    expiringSoon: expiringSoon.map((m) => ({
      id: m.id,
      name: m.member.user.fullName,
      plan: m.plan.name,
      endDate: m.endDate.toISOString().slice(0, 10),
      daysLeft: Math.round((m.endDate - day) / 86_400_000),
    })),
    activities,
  })
}
