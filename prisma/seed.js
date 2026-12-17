// Fills an EMPTY database with sample data. All people here are invented.
// Run with: npm run db:seed          Admin only (no sample data): npm run db:seed -- --admin-only
import bcrypt from 'bcryptjs'
import { prisma } from '../src/config/prisma.js'
import { gymDate, toDateOnly, addDays, startOfGymDay } from '../src/utils/dates.js'

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env

function addMonths(ymd, months) {
  const d = toDateOnly(ymd)
  d.setUTCMonth(d.getUTCMonth() + months)
  return addDays(d.toISOString().slice(0, 10), -1)
}

async function main() {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env')
  if (await prisma.user.count()) return console.log('Database already has data. Nothing changed.')

  await prisma.user.create({
    data: { fullName: 'Gym Administrator', email: ADMIN_EMAIL.toLowerCase(), role: 'ADMIN', passwordHash: await bcrypt.hash(ADMIN_PASSWORD, 12) },
  })
  if (process.argv.includes('--admin-only')) return console.log('Admin created.')

  const plans = []
  for (const [name, durationMonths, price, description] of [
    ['Monthly', 1, 1500, 'Full gym floor and locker access. Good for trying us out.'],
    ['Quarterly', 3, 4000, 'Gym floor plus all group classes.'],
    ['Half Year', 6, 7200, 'Everything in Quarterly, plus a monthly coaching check-in.'],
    ['Annual', 12, 12000, 'Our lowest monthly cost, with classes and coaching included.'],
  ]) plans.push(await prisma.membershipPlan.create({ data: { name, durationMonths, price, description } }))

  const trainers = []
  for (const [fullName, specialty] of [['Niran Sample', 'Strength and powerlifting'], ['Maya Sample', 'Conditioning and HIIT'], ['Ploy Sample', 'Mobility and yoga']]) {
    trainers.push(await prisma.trainer.create({ data: { fullName, specialty } }))
  }

  // Every day gets the same four sessions.
  for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
    for (const [name, startTime, t, capacity] of [['Barbell Basics', '07:00', 0, 10], ['Conditioning', '12:15', 1, 16], ['Strength Club', '18:00', 0, 12], ['Mobility Flow', '19:30', 2, 14]]) {
      await prisma.fitnessClass.create({ data: { name, startTime, dayOfWeek, capacity, durationMinutes: 60, trainerId: trainers[t].id } })
    }
  }

  const names = ['Anan', 'Beam', 'Chai', 'Dao', 'Ethan', 'Fah', 'Gus', 'Hana', 'Ice', 'June', 'Kai', 'Lena', 'Mint', 'Nate', 'Oat', 'Pim', 'Quinn', 'Ray', 'Som', 'Tan', 'Uma', 'Vee', 'Win', 'Yok', 'Zed', 'Aom', 'Boss', 'Cake', 'Dew', 'Earth', 'Film', 'Gift']
  const today = gymDate()
  const memberHash = await bcrypt.hash('Member123!', 10) // demo members only

  for (const [i, first] of names.entries()) {
    const joinedDaysAgo = (names.length - i) * 6
    const joined = startOfGymDay(addDays(today, -joinedDaysAgo))
    const { member } = await prisma.user.create({
      data: {
        fullName: `${first} Sample`, email: `${first.toLowerCase()}@example.test`, passwordHash: memberHash,
        member: { create: { phone: '0800000000', joinedAt: joined, createdAt: joined } },
      },
      include: { member: true },
    })

    // Renew one period after another until now. Every 7th member has lapsed.
    const plan = plans[[0, 1, 0, 2, 1, 3][i % 6]]
    const lapsed = i % 7 === 3
    let start = addDays(today, -joinedDaysAgo)
    while (start <= today) {
      const end = addMonths(start, plan.durationMonths)
      if (lapsed && end >= today) break
      const membership = await prisma.membership.create({
        data: { memberId: member.id, planId: plan.id, startDate: toDateOnly(start), endDate: toDateOnly(end) },
      })
      await prisma.payment.create({
        data: {
          receiptNumber: `RC-${String(membership.id).padStart(6, '0')}`, memberId: member.id, membershipId: membership.id,
          amount: plan.price, method: ['CASH', 'CARD', 'PROMPTPAY', 'BANK_TRANSFER'][i % 4], status: 'PAID',
          paidAt: new Date(Math.min(startOfGymDay(start).getTime() + 10 * 3_600_000, Date.now())),
        },
      })
      start = addDays(end, 1)
    }

    // Some members have already visited today.
    if (!lapsed && i % 3 === 0) {
      const checkInAt = new Date(Math.max(startOfGymDay(today).getTime(), Date.now() - (i + 1) * 9 * 60_000))
      await prisma.attendance.create({
        data: { memberId: member.id, checkInAt, checkOutAt: i % 2 ? new Date() : null },
      })
    }
  }
  console.log('Sample data created.')
}

await main().finally(() => prisma.$disconnect())
