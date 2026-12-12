import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, Role, EventCategory } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'admin@eventora.dev';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminPassword123!';
  const adminName = process.env.SEED_ADMIN_NAME || 'Eventora Admin';

  const adminHash = await bcrypt.hash(adminPassword, 10);
  const demoUserHash = await bcrypt.hash('DemoUser123!', 10);

  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, role: Role.ADMIN },
    create: {
      name: adminName,
      email: adminEmail,
      passwordHash: adminHash,
      role: Role.ADMIN,
    },
  });

  const demoUser = await prisma.user.upsert({
    where: { email: 'demo@eventora.dev' },
    update: { name: 'Aarav Mehta' },
    create: {
      name: 'Aarav Mehta',
      email: 'demo@eventora.dev',
      passwordHash: demoUserHash,
      role: Role.USER,
    },
  });

  const now = Date.now();
  const daysFromNow = (days: number) =>
    new Date(now + days * 24 * 60 * 60 * 1000);

  const sampleEvents = [
    {
      eventCode: 'EVT-CON-101',
      name: 'Midnight Symphony Live',
      description:
        'An immersive orchestral and electronic fusion concert under the open skyline with 360° spatial audio.',
      venue: 'Grand Amphitheatre, Bengaluru',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(8),
      ticketPrice: '1499.00',
      availableSeats: 92,
      totalSeats: 120,
      imageUrl:
        'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CONF-202',
      name: 'Cloud & AI Systems Summit 2027',
      description:
        'Full-day engineering conference featuring distributed systems keynotes, live architecture clinics, and networking.',
      venue: 'Tech Convention Center, Hyderabad',
      category: EventCategory.CONFERENCE,
      dateTime: daysFromNow(14),
      ticketPrice: '2499.00',
      availableSeats: 48,
      totalSeats: 80,
      imageUrl:
        'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-SPT-303',
      name: 'Premier Night Cricket Clash',
      description:
        'Floodlit T20 exhibition match featuring top regional squads, fan zone, and live stadium DJ.',
      venue: 'Chinnaswamy Arena, Bengaluru',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(21),
      ticketPrice: '899.00',
      availableSeats: 210,
      totalSeats: 250,
      imageUrl:
        'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-THT-404',
      name: 'The Glass Stage — Acoustic Drama',
      description:
        'Award-winning contemporary theatre staged with live chamber scoring and intimate seating.',
      venue: 'Prithvi Cultural Hall, Mumbai',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(28),
      ticketPrice: '650.00',
      availableSeats: 18,
      totalSeats: 60,
      imageUrl:
        'https://images.unsplash.com/photo-1503095396549-807759245b35?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-WKS-505',
      name: 'Full-Stack & TDD Masterclass',
      description:
        'Hands-on weekend bootcamp on TypeScript, PostgreSQL concurrency, and automated testing.',
      venue: '91Springboard Hub, Pune',
      category: EventCategory.WORKSHOP,
      dateTime: daysFromNow(11),
      ticketPrice: '999.00',
      availableSeats: 0,
      totalSeats: 40,
      imageUrl:
        'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-FST-606',
      name: 'Sunburn Horizon Music Festival',
      description:
        'Two-stage sunset-to-midnight electronic and indie festival with artisan food stalls.',
      venue: 'Vagator Lawns, Goa',
      category: EventCategory.FESTIVAL,
      dateTime: daysFromNow(35),
      ticketPrice: '1999.00',
      availableSeats: 180,
      totalSeats: 200,
      imageUrl:
        'https://images.unsplash.com/photo-1470229722913-7c0e2dbbafd3?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CON-707',
      name: 'Indie Vinyl & Jazz Rooftop',
      description:
        'Intimate rooftop quartet session with craft mocktails and city skyline views.',
      venue: 'Skyline Terrace, Mumbai',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(5),
      ticketPrice: '799.00',
      availableSeats: 12,
      totalSeats: 50,
      imageUrl:
        'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CONF-808',
      name: 'FinTech & Product Leaders Forum',
      description:
        'Executive panels on payments infrastructure, fraud prevention, and product scaling.',
      venue: 'Leela Palace, Bengaluru',
      category: EventCategory.CONFERENCE,
      dateTime: daysFromNow(19),
      ticketPrice: '3499.00',
      availableSeats: 64,
      totalSeats: 100,
      imageUrl:
        'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-SPT-909',
      name: 'Pro Kabaddi & Futsal Night',
      description:
        'Double-header indoor arena showdown with live commentary and fan giveaways.',
      venue: 'Indira Gandhi Arena, New Delhi',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(16),
      ticketPrice: '499.00',
      availableSeats: 145,
      totalSeats: 180,
      imageUrl:
        'https://images.unsplash.com/photo-1574629810360-7efbbe195018?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-WKS-1010',
      name: 'UI/UX Motion & Design Systems Lab',
      description:
        'Interactive design engineering workshop covering Tailwind, Framer Motion, and accessibility.',
      venue: 'T-Hub Innovation Campus, Hyderabad',
      category: EventCategory.WORKSHOP,
      dateTime: daysFromNow(9),
      ticketPrice: '1199.00',
      availableSeats: 28,
      totalSeats: 40,
      imageUrl:
        'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-THT-1111',
      name: 'Stand-Up & Improv Comedy Gala',
      description:
        'Five headlining comics in an unscripted 2-hour live comedy special.',
      venue: 'Music Academy Hall, Chennai',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(6),
      ticketPrice: '399.00',
      availableSeats: 0,
      totalSeats: 120,
      imageUrl:
        'https://images.unsplash.com/photo-1527224857830-43a7acc85260?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-OTH-1212',
      name: 'Stargazing & Astrophotography Camp',
      description:
        'Guided deep-sky telescope session and night-sky photography clinic outside the city.',
      venue: 'Nandi Hills Observatory Deck, Bengaluru',
      category: EventCategory.OTHER,
      dateTime: daysFromNow(24),
      ticketPrice: '1299.00',
      availableSeats: 22,
      totalSeats: 30,
      imageUrl:
        'https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-1313',
      name: 'IMAX Sci-Fi Movie Premiere Night',
      description:
        'First-day first-show Laser IMAX movie screening in India with director Q&A and Dolby Atmos sound.',
      venue: 'PVR ICON IMAX, Lower Parel, Mumbai',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(4),
      ticketPrice: '599.00',
      availableSeats: 68,
      totalSeats: 100,
      imageUrl:
        'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-1414',
      name: 'Indian Cinema Classics Open-Air Movie',
      description:
        'Under-the-stars restored Indian movie screening with gourmet popcorn and acoustic pre-show.',
      venue: 'AMB Cinemas Rooftop, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(7),
      ticketPrice: '449.00',
      availableSeats: 45,
      totalSeats: 70,
      imageUrl:
        'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CRK-1515',
      name: 'India vs Australia T20 Cricket Match',
      description:
        'High-voltage international T20 cricket clash in India under floodlights with 30,000+ fans.',
      venue: 'Wankhede Stadium, Mumbai',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(12),
      ticketPrice: '1799.00',
      availableSeats: 320,
      totalSeats: 400,
      imageUrl:
        'https://images.unsplash.com/photo-1540747913346-19e32dc3e97e?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CRK-1616',
      name: 'IPL Super Clash — Bengaluru vs Chennai',
      description:
        'Blockbuster Indian T20 cricket rivalry live from the stands with fan jersey zone.',
      venue: 'M. Chinnaswamy Stadium, Bengaluru',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(15),
      ticketPrice: '2199.00',
      availableSeats: 85,
      totalSeats: 250,
      imageUrl:
        'https://images.unsplash.com/photo-1531415074968-036ba1b575da?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-CON-1717',
      name: 'Bollywood & Sufi Live Concert Tour',
      description:
        'Grand live concert featuring India top playback vocalists and a 20-piece symphony.',
      venue: 'Jawaharlal Nehru Stadium, New Delhi',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(20),
      ticketPrice: '1599.00',
      availableSeats: 190,
      totalSeats: 250,
      imageUrl:
        'https://images.unsplash.com/photo-1459749411175-04bf5292ceea?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-1818',
      name: 'Mythological Epic 4DX Movie Premiere',
      description:
        'Pan-India 4DX motion-seat movie premiere with Telugu, Hindi, and Tamil Dolby Atmos audio.',
      venue: 'Prasads Multiplex, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(3),
      ticketPrice: '549.00',
      availableSeats: 42,
      totalSeats: 120,
      imageUrl:
        'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-1919',
      name: 'Midnight Thriller IMAX Movie Screening',
      description:
        'Special midnight Laser IMAX movie show in India with director intro and collector poster.',
      venue: 'INOX Megaplex, Inorbit Mall, Mumbai',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(5),
      ticketPrice: '699.00',
      availableSeats: 76,
      totalSeats: 140,
      imageUrl:
        'https://images.unsplash.com/photo-1478720568477-152d9b164e26?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-2020',
      name: 'Cyberpunk Anime & Sci-Fi Movie Marathon',
      description:
        'Back-to-back theatrical IMAX anime movie double feature for Bengaluru cinema fans.',
      venue: 'PVR Director’s Cut, Phoenix Marketcity, Bengaluru',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(10),
      ticketPrice: '849.00',
      availableSeats: 34,
      totalSeats: 80,
      imageUrl:
        'https://images.unsplash.com/photo-1595769816263-9b910be24d5f?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-2121',
      name: 'Kollywood Blockbuster FDFS Movie Event',
      description:
        'First-Day First-Show celebration movie screening in India with fan-club brass band.',
      venue: 'Sathyam Cinemas, Royapettah, Chennai',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(2),
      ticketPrice: '349.00',
      availableSeats: 19,
      totalSeats: 160,
      imageUrl:
        'https://images.unsplash.com/photo-1440404653325-ab127d49abc1?auto=format&fit=crop&w=1200&q=80',
    },
    {
      eventCode: 'EVT-MOV-2222',
      name: 'Indie Film Festival & Short Movie Showcase',
      description:
        'Curated selection of award-winning Indian independent short movies and filmmaker panel.',
      venue: 'Siri Fort Auditorium, New Delhi',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(13),
      ticketPrice: '299.00',
      availableSeats: 95,
      totalSeats: 150,
      imageUrl:
        'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=80',
    },
  ];

  const createdEvents: Record<string, string> = {};
  for (const ev of sampleEvents) {
    const saved = await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {
        description: ev.description,
        category: ev.category,
        imageUrl: ev.imageUrl,
        availableSeats: ev.availableSeats,
        totalSeats: ev.totalSeats,
      },
      create: ev,
    });
    createdEvents[ev.eventCode] = saved.id;
  }

  // Sample active offers
  await prisma.offer.upsert({
    where: { code: 'EVENTORA15' },
    update: { isActive: true, startsAt: daysFromNow(-2), endsAt: daysFromNow(30) },
    create: {
      code: 'EVENTORA15',
      title: 'Welcome 15% Off Any Event',
      description: 'Platform-wide introductory discount on upcoming events.',
      discountPercent: 15,
      eventId: null,
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(30),
      isActive: true,
    },
  });

  await prisma.offer.upsert({
    where: { code: 'SYMPHONY25' },
    update: {
      isActive: true,
      eventId: createdEvents['EVT-CON-101'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(15),
    },
    create: {
      code: 'SYMPHONY25',
      title: 'Midnight Symphony VIP 25% Off',
      description: 'Special launch offer for Midnight Symphony Live.',
      discountPercent: 25,
      eventId: createdEvents['EVT-CON-101'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(15),
      isActive: true,
    },
  });

  await prisma.offer.upsert({
    where: { code: 'TECH10' },
    update: {
      isActive: true,
      eventId: createdEvents['EVT-CONF-202'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(20),
    },
    create: {
      code: 'TECH10',
      title: 'Cloud & AI Summit 10% Off',
      description: 'Developer community discount for Cloud & AI Systems Summit.',
      discountPercent: 10,
      eventId: createdEvents['EVT-CONF-202'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(20),
      isActive: true,
    },
  });

  await prisma.offer.upsert({
    where: { code: 'WEEKEND20' },
    update: {
      isActive: true,
      eventId: createdEvents['EVT-FST-606'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(30),
    },
    create: {
      code: 'WEEKEND20',
      title: 'Goa Festival Early Bird 20% Off',
      description: '20% off passes for Sunburn Horizon Music Festival.',
      discountPercent: 20,
      eventId: createdEvents['EVT-FST-606'],
      startsAt: daysFromNow(-2),
      endsAt: daysFromNow(30),
      isActive: true,
    },
  });

  // Sample booking, wishlist, and notification for demo user if none exist yet
  const existingBookings = await prisma.booking.count({
    where: { userId: demoUser.id },
  });

  if (existingBookings === 0 && createdEvents['EVT-CON-101']) {
    await prisma.booking.create({
      data: {
        bookingReference: 'EVT-2026-DEMO101',
        userId: demoUser.id,
        eventId: createdEvents['EVT-CON-101'],
        tickets: 2,
        unitPriceSnapshot: '1499.00',
        discountPercentSnapshot: 0,
        totalPrice: '2998.00',
        status: 'CONFIRMED',
      },
    });

    await prisma.wishlist.upsert({
      where: {
        userId_eventId: {
          userId: demoUser.id,
          eventId: createdEvents['EVT-FST-606'],
        },
      },
      update: {},
      create: {
        userId: demoUser.id,
        eventId: createdEvents['EVT-FST-606'],
      },
    });

    await prisma.notification.createMany({
      data: [
        {
          userId: demoUser.id,
          type: 'BOOKING_CONFIRMED',
          title: 'Booking Confirmed',
          message:
            'Confirmed 2 ticket(s) for "Midnight Symphony Live" (Ref: EVT-2026-DEMO101).',
          linkUrl: '/bookings',
          eventId: createdEvents['EVT-CON-101'],
          isRead: false,
        },
        {
          userId: demoUser.id,
          type: 'OFFER_PROMOTION',
          title: 'New Offer: 25% Off',
          message:
            'Midnight Symphony VIP 25% Off — Use code SYMPHONY25 at checkout.',
          linkUrl: `/events/${createdEvents['EVT-CON-101']}`,
          eventId: createdEvents['EVT-CON-101'],
          isRead: false,
        },
      ],
    });
  }

  console.log(
    'Seed completed: admin (admin@eventora.dev), demo user (demo@eventora.dev), 6 events, 2 offers, and demo booking/notifications.'
  );
}

main()
  .catch((err) => {
    console.error('Seed error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
