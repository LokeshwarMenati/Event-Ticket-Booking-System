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
      imageUrl: '/banners/midnight-symphony.jpg',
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
      imageUrl: '/banners/tech-ai-summit.jpg',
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
      imageUrl: '/banners/cricket-t20-bengaluru.jpg',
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
      imageUrl: '/banners/glass-stage-drama.jpg',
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
      imageUrl: '/banners/tdd-workshop.jpg',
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
      imageUrl: '/banners/sunburn-goa.jpg',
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
      imageUrl: '/banners/indie-jazz-rooftop.jpg',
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
      imageUrl: '/banners/fintech-forum.jpg',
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
      imageUrl: '/banners/pro-kabaddi-futsal.jpg',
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
      imageUrl: '/banners/ux-motion-lab.jpg',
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
      imageUrl: '/banners/standup-comedy-gala.jpg',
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
      imageUrl: '/banners/stargazing-nandi-hills.jpg',
    },
    {
      eventCode: 'EVT-MOV-1313',
      name: 'King (Hindi · Bollywood IMAX)',
      description:
        'Now Showing / Holiday Advance Open: Bollywood action thriller starring Shah Rukh Khan, Suhana Khan & Deepika Padukone, directed by Siddharth Anand (IMAX 2D / Dolby Atmos).',
      venue: 'PVR ICON IMAX, Lower Parel, Mumbai',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T19:00:00+05:30'),
      ticketPrice: '590.00',
      availableSeats: 68,
      totalSeats: 120,
      imageUrl: '/posters/king.jpg',
    },
    {
      eventCode: 'EVT-MOV-1414',
      name: 'Vrushakarma (Telugu · Tollywood)',
      description:
        'Now Showing Tollywood supernatural mystery-thriller starring Naga Chaitanya & Meenakshi Chaudhary, directed by Karthik Varma Dandu (Story: Sukumar) in Dolby Atmos.',
      venue: 'AMB Cinemas, Gachibowli, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(2),
      ticketPrice: '395.00',
      availableSeats: 54,
      totalSeats: 100,
      imageUrl: '/posters/vrushakarma.jpg',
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
      imageUrl: '/banners/cricket-ind-aus.jpg',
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
      imageUrl: '/banners/cricket-ipl-rcb-csk.jpg',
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
      imageUrl: '/banners/bollywood-sufi-concert.jpg',
    },
    {
      eventCode: 'EVT-MOV-1818',
      name: 'Fauzi (Telugu · Pan-India IMAX)',
      description:
        'Upcoming Tollywood & Pan-India war action epic starring Prabhas & Imanvi, directed by Hanu Raghavapudi (Releasing Mar 19, 2027).',
      venue: 'Prasads Multiplex, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-03-19T18:00:00+05:30'),
      ticketPrice: '490.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/fauzi.jpg',
    },
    {
      eventCode: 'EVT-MOV-1919',
      name: 'Bhooth Bangla (Hindi · Bollywood)',
      description:
        'Upcoming Bollywood horror-comedy starring Akshay Kumar, Paresh Rawal, Tabu & Wamiqa Gabbi, directed by Priyadarshan.',
      venue: 'INOX Megaplex, Inorbit Mall, Mumbai',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-01-16T20:15:00+05:30'),
      ticketPrice: '420.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/bhooth-bangla.jpg',
    },
    {
      eventCode: 'EVT-MOV-2020',
      name: 'Peddi (Telugu · Tollywood)',
      description:
        'Now Showing Tollywood sports action drama starring Ram Charan, Janhvi Kapoor & Shiva Rajkumar, directed by Buchi Babu Sana.',
      venue: 'AAA Cinemas, Ameerpet, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(3),
      ticketPrice: '390.00',
      availableSeats: 62,
      totalSeats: 120,
      imageUrl: '/posters/peddi.jpg',
    },
    {
      eventCode: 'EVT-MOV-2121',
      name: 'Train (Tamil · Kollywood)',
      description:
        'Now Showing Kollywood action thriller starring Vijay Sethupathi & Shruti Haasan, directed by Mysskin.',
      venue: 'Sathyam Cinemas, Royapettah, Chennai',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(1),
      ticketPrice: '280.00',
      availableSeats: 29,
      totalSeats: 160,
      imageUrl: '/posters/train.jpg',
    },
    {
      eventCode: 'EVT-MOV-2222',
      name: 'Border 2 (Hindi · Bollywood)',
      description:
        'Upcoming Bollywood epic war action drama in IMAX & Dolby Atmos across major Indian multiplexes.',
      venue: 'PVR Director’s Cut, Ambience Mall, New Delhi',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-01-23T19:30:00+05:30'),
      ticketPrice: '520.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/border-2.jpg',
    },
    {
      eventCode: 'EVT-MOV-2323',
      name: 'Varanasi (Telugu · Pan-India IMAX)',
      description:
        'Upcoming Tollywood & Pan-India adventure epic starring Mahesh Babu, Priyanka Chopra & Prithviraj Sukumaran, directed by S.S. Rajamouli (Releasing Apr 7, 2027).',
      venue: 'AMB Cinemas Laser IMAX, Hyderabad',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-04-07T18:30:00+05:30'),
      ticketPrice: '590.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/varanasi.jpg',
    },
    {
      eventCode: 'EVT-MOV-2424',
      name: 'Ramayana: Part 1 (Hindi · Pan-India IMAX)',
      description:
        'Upcoming Pan-India mythological epic starring Ranbir Kapoor, Yash & Sai Pallavi, directed by Nitesh Tiwari.',
      venue: 'PVR IMAX, Phoenix Marketcity, Bengaluru',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-05-14T19:00:00+05:30'),
      ticketPrice: '590.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/ramayana-part-1.jpg',
    },
    {
      eventCode: 'EVT-MOV-2525',
      name: 'Toxic: A Fairy Tale for Grown-Ups (Kannada · Sandalwood)',
      description:
        'Upcoming Sandalwood & Pan-India psychological gangster thriller starring Yash, Kiara Advani, Nayanthara & Huma Qureshi, directed by Geetu Mohandas.',
      venue: 'PVR Orion Mall IMAX, Rajajinagar, Bengaluru',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-02-19T18:30:00+05:30'),
      ticketPrice: '450.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/toxic.jpg',
    },
    {
      eventCode: 'EVT-MOV-2626',
      name: 'Jana Nayagan (Tamil · Kollywood)',
      description:
        'Upcoming Kollywood political action drama starring Vijay, Pooja Hegde, Bobby Deol & Mamitha Baiju, directed by H. Vinoth.',
      venue: 'Rohini Silver Screens, Koyambedu, Chennai',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-01-14T18:00:00+05:30'),
      ticketPrice: '320.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/jana-nayagan.jpg',
    },
    {
      eventCode: 'EVT-MOV-2727',
      name: 'Patriot (Malayalam · Mollywood)',
      description:
        'Upcoming Mollywood spy action thriller starring Mammootty, Mohanlal, Fahadh Faasil & Nayanthara, directed by Mahesh Narayanan.',
      venue: 'PVR Lulu Mall, Edappally, Kochi',
      category: EventCategory.MOVIE,
      dateTime: new Date('2027-02-05T19:30:00+05:30'),
      ticketPrice: '290.00',
      availableSeats: 0,
      totalSeats: 0,
      imageUrl: '/posters/patriot.jpg',
    },
    {
      eventCode: 'EVT-MOV-2828',
      name: 'Moonwalk (Tamil · Pan-India)',
      description:
        'Now Showing / Advance Open Kollywood musical comedy starring Prabhu Deva & Yogi Babu with music by A.R. Rahman (Releasing Dec 24, 2026).',
      venue: 'PVR Palazzo, Nexus Vijaya Mall, Chennai',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T19:15:00+05:30'),
      ticketPrice: '310.00',
      availableSeats: 58,
      totalSeats: 110,
      imageUrl: '/posters/moonwalk.jpg',
    },
    {
      eventCode: 'EVT-MOV-2929',
      name: 'Alpha (Hindi · Bollywood)',
      description:
        'Now Showing Bollywood YRF Spy Universe action thriller starring Alia Bhatt, Sharvari, Anil Kapoor & Bobby Deol.',
      venue: 'Cinepolis IMAX, Seasons Mall, Pune',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(2),
      ticketPrice: '440.00',
      availableSeats: 51,
      totalSeats: 90,
      imageUrl: '/posters/alpha.jpg',
    },
    // Multi-city Bookable Events across Mumbai, Kochi, Pune, Goa, New Delhi, Chennai & Hyderabad
    {
      eventCode: 'EVT-MUM-3001',
      name: 'Comedy Legends Unplugged — NCPA Special',
      description:
        'Star-studded Mumbai stand-up comedy & improv showcase live at NCPA.',
      venue: 'NCPA Tata Theatre, Nariman Point, Mumbai',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(6),
      ticketPrice: '799.00',
      availableSeats: 84,
      totalSeats: 150,
      imageUrl: '/banners/standup-comedy-gala.jpg',
    },
    {
      eventCode: 'EVT-MUM-3002',
      name: 'Mumbai Cloud & AI Engineering Summit',
      description:
        'Enterprise engineering keynotes, PostgreSQL scaling labs & product leadership sessions in BKC.',
      venue: 'Jio World Convention Centre, BKC, Mumbai',
      category: EventCategory.CONFERENCE,
      dateTime: daysFromNow(18),
      ticketPrice: '1999.00',
      availableSeats: 112,
      totalSeats: 200,
      imageUrl: '/banners/tech-ai-summit.jpg',
    },
    {
      eventCode: 'EVT-MUM-3003',
      name: 'Vrushakarma — IMAX 2D (Mumbai Show)',
      description:
        'Now Showing Tollywood & Pan-India supernatural thriller starring Naga Chaitanya in Hindi & Telugu.',
      venue: 'INOX Maison, Jio World Drive, Mumbai',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(3),
      ticketPrice: '460.00',
      availableSeats: 66,
      totalSeats: 120,
      imageUrl: '/posters/vrushakarma.jpg',
    },
    {
      eventCode: 'EVT-KOC-3101',
      name: 'Kochi Waterfront Indie & Sufi Night',
      description:
        'Open-air sunset concert by the Kochi backwaters with live strings and contemporary Indian vocalists.',
      venue: 'Bolgatty Palace Waterfront, Kochi',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(9),
      ticketPrice: '699.00',
      availableSeats: 110,
      totalSeats: 180,
      imageUrl: '/banners/bollywood-sufi-concert.jpg',
    },
    {
      eventCode: 'EVT-KOC-3102',
      name: 'Kerala Coastal Pro Futsal & Kabaddi Night',
      description:
        'High-energy indoor floodlit sports double-header featuring regional champions.',
      venue: 'Jawaharlal Nehru Indoor Stadium, Kaloor, Kochi',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(15),
      ticketPrice: '450.00',
      availableSeats: 135,
      totalSeats: 220,
      imageUrl: '/banners/pro-kabaddi-futsal.jpg',
    },
    {
      eventCode: 'EVT-KOC-3103',
      name: 'King (Pan-India IMAX — Kochi)',
      description:
        'Advance Booking Open: Shah Rukh Khan action thriller screening in Laser IMAX with English subtitles.',
      venue: 'PVR Luxe IMAX, Lulu Mall, Kochi',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T19:30:00+05:30'),
      ticketPrice: '490.00',
      availableSeats: 72,
      totalSeats: 110,
      imageUrl: '/posters/king.jpg',
    },
    {
      eventCode: 'EVT-KOC-3104',
      name: 'Kochi Product & Motion Design Lab',
      description:
        'Hands-on weekend UI/UX motion engineering workshop at Infopark.',
      venue: 'Infopark Technology Hub, Kakkanad, Kochi',
      category: EventCategory.WORKSHOP,
      dateTime: daysFromNow(17),
      ticketPrice: '899.00',
      availableSeats: 34,
      totalSeats: 50,
      imageUrl: '/banners/ux-motion-lab.jpg',
    },
    {
      eventCode: 'EVT-PUN-3201',
      name: 'Pune Midnight Symphony & Indie Electronica',
      description:
        'Live orchestral and electronic stage show under open skies with curated food arena.',
      venue: 'Mahalaxmi Lawns, Kharadi, Pune',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(11),
      ticketPrice: '899.00',
      availableSeats: 140,
      totalSeats: 220,
      imageUrl: '/banners/midnight-symphony.jpg',
    },
    {
      eventCode: 'EVT-PUN-3202',
      name: 'Maharashtra T20 Floodlight Trophy',
      description:
        'Night stadium T20 cricket clash with fan zones and live fireworks.',
      venue: 'MCA International Stadium, Gahunje, Pune',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(19),
      ticketPrice: '699.00',
      availableSeats: 195,
      totalSeats: 300,
      imageUrl: '/banners/cricket-t20-bengaluru.jpg',
    },
    {
      eventCode: 'EVT-PUN-3203',
      name: 'Pune Stand-Up & Storytelling Night',
      description:
        'Weekend comedy showcase featuring top touring comics from across India.',
      venue: 'Bal Gandharva Rang Mandir, Shivajinagar, Pune',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(7),
      ticketPrice: '499.00',
      availableSeats: 52,
      totalSeats: 120,
      imageUrl: '/banners/standup-comedy-gala.jpg',
    },
    {
      eventCode: 'EVT-GOA-3301',
      name: 'Goa Coastal Jazz & Acoustic Sunset',
      description:
        'Intimate cliffside live jazz and indie vinyl showcase overlooking the Arabian Sea.',
      venue: 'Anjuna Cliff Terrace, North Goa',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(14),
      ticketPrice: '999.00',
      availableSeats: 68,
      totalSeats: 100,
      imageUrl: '/banners/indie-jazz-rooftop.jpg',
    },
    {
      eventCode: 'EVT-GOA-3302',
      name: 'Arambol Milky Way Stargazing Camp',
      description:
        'Guided night-sky telescope and astrophotography session away from city lights.',
      venue: 'Arambol Ridge Observatory, Goa',
      category: EventCategory.OTHER,
      dateTime: daysFromNow(22),
      ticketPrice: '1199.00',
      availableSeats: 26,
      totalSeats: 40,
      imageUrl: '/banners/stargazing-nandi-hills.jpg',
    },
    {
      eventCode: 'EVT-GOA-3303',
      name: 'King (IMAX Holiday Special — Goa)',
      description:
        'Advance Booking Open: Special Christmas Eve multiplex screening in Panjim.',
      venue: 'INOX Multiplex, Old GMC Heritage, Panjim, Goa',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T20:00:00+05:30'),
      ticketPrice: '380.00',
      availableSeats: 64,
      totalSeats: 100,
      imageUrl: '/posters/king.jpg',
    },
    {
      eventCode: 'EVT-DEL-3401',
      name: 'Delhi FinTech & AI Leaders Conclave',
      description:
        'National summit covering digital public infrastructure, payments & AI governance.',
      venue: 'Bharat Mandapam, Pragati Maidan, New Delhi',
      category: EventCategory.CONFERENCE,
      dateTime: daysFromNow(25),
      ticketPrice: '2199.00',
      availableSeats: 96,
      totalSeats: 180,
      imageUrl: '/banners/fintech-forum.jpg',
    },
    {
      eventCode: 'EVT-DEL-3402',
      name: 'Mandi House Contemporary Stage Drama',
      description:
        'Critically acclaimed evening theatrical production with live chamber ensemble.',
      venue: 'Kamani Auditorium, Mandi House, New Delhi',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(10),
      ticketPrice: '599.00',
      availableSeats: 48,
      totalSeats: 100,
      imageUrl: '/banners/glass-stage-drama.jpg',
    },
    {
      eventCode: 'EVT-CHE-3501',
      name: 'Chennai Super Night T20 Cricket Clash',
      description:
        'Sold-out style T20 rivalry under Chepauk stadium floodlights.',
      venue: 'MA Chidambaram Stadium, Chepauk, Chennai',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(23),
      ticketPrice: '1499.00',
      availableSeats: 165,
      totalSeats: 300,
      imageUrl: '/banners/cricket-ipl-rcb-csk.jpg',
    },
    {
      eventCode: 'EVT-CHE-3502',
      name: 'IIT Madras Full-Stack & Systems Workshop',
      description:
        'Full-day practical engineering clinic on TypeScript, Prisma & PostgreSQL concurrency.',
      venue: 'IIT Madras Research Park, Taramani, Chennai',
      category: EventCategory.WORKSHOP,
      dateTime: daysFromNow(16),
      ticketPrice: '899.00',
      availableSeats: 38,
      totalSeats: 60,
      imageUrl: '/banners/tdd-workshop.jpg',
    },
    {
      eventCode: 'EVT-HYD-3601',
      name: 'Deccan Horizon Electronic Music Festival',
      description:
        'Weekend outdoor electronic & indie concert festival with laser light stages.',
      venue: 'HITEX Exhibition Grounds, Madhapur, Hyderabad',
      category: EventCategory.FESTIVAL,
      dateTime: daysFromNow(27),
      ticketPrice: '1499.00',
      availableSeats: 175,
      totalSeats: 250,
      imageUrl: '/banners/sunburn-goa.jpg',
    },
    {
      eventCode: 'EVT-HYD-3602',
      name: 'IPL Super Clash — Hyderabad vs Mumbai (Cricket)',
      description:
        'Blockbuster Indian T20 cricket showdown under Uppal stadium floodlights with interactive fan zones and stadium DJ.',
      venue: 'Rajiv Gandhi International Cricket Stadium, Uppal, Hyderabad',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(14),
      ticketPrice: '1499.00',
      availableSeats: 240,
      totalSeats: 400,
      imageUrl: '/banners/cricket-ipl-rcb-csk.jpg',
    },
    {
      eventCode: 'EVT-HYD-3603',
      name: 'Hyderabad Stand-Up Comedy Gala',
      description:
        'Saturday night stand-up comedy and storytelling special featuring India’s top touring comics.',
      venue: 'Shilpakala Vedika, Madhapur, Hyderabad',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(8),
      ticketPrice: '599.00',
      availableSeats: 78,
      totalSeats: 150,
      imageUrl: '/banners/standup-comedy-gala.jpg',
    },
    {
      eventCode: 'EVT-DEL-3403',
      name: 'India T20 International — Delhi Floodlight Cricket',
      description:
        'High-stakes international T20 cricket clash at Kotla featuring boundary-line fan seating and live pre-match concert.',
      venue: 'Arun Jaitley Cricket Stadium, Bahadur Shah Zafar Marg, New Delhi',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(17),
      ticketPrice: '1699.00',
      availableSeats: 280,
      totalSeats: 400,
      imageUrl: '/banners/cricket-ind-aus.jpg',
    },
    {
      eventCode: 'EVT-DEL-3404',
      name: 'King (Hindi · Bollywood IMAX — New Delhi)',
      description:
        'Advance Booking Open: Shah Rukh Khan action thriller in Laser IMAX and Dolby Atmos at Connaught Place.',
      venue: 'PVR Plaza IMAX, Connaught Place, New Delhi',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T19:30:00+05:30'),
      ticketPrice: '520.00',
      availableSeats: 64,
      totalSeats: 120,
      imageUrl: '/posters/king.jpg',
    },
    {
      eventCode: 'EVT-KOC-3105',
      name: 'Kochi International T20 Cricket Match',
      description:
        'Floodlit exhibition cricket night under stadium lights with Kerala fan stands and music.',
      venue: 'Jawaharlal Nehru Stadium, Kaloor, Kochi',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(22),
      ticketPrice: '1199.00',
      availableSeats: 210,
      totalSeats: 300,
      imageUrl: '/banners/cricket-ind-aus.jpg',
    },
    {
      eventCode: 'EVT-KOC-3106',
      name: 'Kochi Stand-Up Comedy & Improv Club',
      description:
        'Evening live comedy night featuring regional and national comedians.',
      venue: 'JT Performing Arts Centre, Maradu, Kochi',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(12),
      ticketPrice: '499.00',
      availableSeats: 55,
      totalSeats: 100,
      imageUrl: '/banners/standup-comedy-gala.jpg',
    },
    {
      eventCode: 'EVT-BLR-3701',
      name: 'Peddi (Telugu · Tollywood — Bengaluru)',
      description:
        'Now Showing Tollywood sports action drama starring Ram Charan & Janhvi Kapoor in Dolby Atmos.',
      venue: 'PVR IMAX, Phoenix Marketcity, Whitefield, Bengaluru',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(3),
      ticketPrice: '410.00',
      availableSeats: 58,
      totalSeats: 110,
      imageUrl: '/posters/peddi.jpg',
    },
    {
      eventCode: 'EVT-BLR-3702',
      name: 'Bengaluru Stand-Up Comedy All-Stars',
      description:
        'Uncut two-hour live stand-up comedy marathon with Bengaluru’s favorite headliners.',
      venue: 'Good Shepherd Auditorium, Residency Road, Bengaluru',
      category: EventCategory.THEATRE,
      dateTime: daysFromNow(9),
      ticketPrice: '549.00',
      availableSeats: 74,
      totalSeats: 140,
      imageUrl: '/banners/standup-comedy-gala.jpg',
    },
    {
      eventCode: 'EVT-GOA-3304',
      name: 'Goa Floodlight T20 Beach Cricket Carnival',
      description:
        'Coastal floodlit T20 exhibition cricket evening with live DJ sets and food pop-ups.',
      venue: 'Dr. Rajendra Prasad Stadium, Margao, Goa',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(20),
      ticketPrice: '899.00',
      availableSeats: 160,
      totalSeats: 240,
      imageUrl: '/banners/cricket-t20-bengaluru.jpg',
    },
    {
      eventCode: 'EVT-KOL-3801',
      name: 'Eden Gardens T20 Cricket Thriller — Kolkata vs Bengaluru',
      description:
        'Iconic floodlit T20 cricket clash at Eden Gardens with 60,000-fan atmosphere.',
      venue: 'Eden Gardens Cricket Stadium, Maidan, Kolkata',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(18),
      ticketPrice: '1599.00',
      availableSeats: 290,
      totalSeats: 450,
      imageUrl: '/banners/cricket-ipl-rcb-csk.jpg',
    },
    {
      eventCode: 'EVT-KOL-3802',
      name: 'King (Bollywood IMAX — Kolkata)',
      description:
        'Advance Booking Open: Shah Rukh Khan & Deepika Padukone action thriller at South City IMAX.',
      venue: 'INOX IMAX, South City Mall, Kolkata',
      category: EventCategory.MOVIE,
      dateTime: new Date('2026-12-24T19:00:00+05:30'),
      ticketPrice: '450.00',
      availableSeats: 76,
      totalSeats: 120,
      imageUrl: '/posters/king.jpg',
    },
    {
      eventCode: 'EVT-KOL-3803',
      name: 'Kolkata Symphony & Sufi Fusion Concert',
      description:
        'Grand orchestral and Sufi fusion music tour with live contemporary ensemble.',
      venue: 'Nazrul Mancha, Rabindra Sarobar, Kolkata',
      category: EventCategory.CONCERT,
      dateTime: daysFromNow(24),
      ticketPrice: '799.00',
      availableSeats: 115,
      totalSeats: 180,
      imageUrl: '/banners/bollywood-sufi-concert.jpg',
    },
    {
      eventCode: 'EVT-AMD-3901',
      name: 'Narendra Modi Stadium Mega T20 Cricket Match',
      description:
        'International T20 floodlit cricket showcase at the world’s largest cricket stadium.',
      venue: 'Narendra Modi Stadium, Motera, Ahmedabad',
      category: EventCategory.SPORTS,
      dateTime: daysFromNow(21),
      ticketPrice: '1899.00',
      availableSeats: 340,
      totalSeats: 500,
      imageUrl: '/banners/cricket-ind-aus.jpg',
    },
    {
      eventCode: 'EVT-AMD-3902',
      name: 'Vrushakarma (IMAX 2D — Ahmedabad)',
      description:
        'Now Showing Pan-India supernatural mystery-thriller starring Naga Chaitanya.',
      venue: 'PVR Acropolis IMAX, Thaltej, Ahmedabad',
      category: EventCategory.MOVIE,
      dateTime: daysFromNow(4),
      ticketPrice: '390.00',
      availableSeats: 62,
      totalSeats: 110,
      imageUrl: '/posters/vrushakarma.jpg',
    },
    {
      eventCode: 'EVT-AMD-3903',
      name: 'Ahmedabad Cloud, FinTech & AI Summit',
      description:
        'Regional developer and product engineering conference covering distributed backends & AI systems.',
      venue: 'Mahatma Mandir Convention Centre, Ahmedabad',
      category: EventCategory.CONFERENCE,
      dateTime: daysFromNow(26),
      ticketPrice: '1499.00',
      availableSeats: 95,
      totalSeats: 160,
      imageUrl: '/banners/tech-ai-summit.jpg',
    },
  ];

  const createdEvents: Record<string, string> = {};
  for (const ev of sampleEvents) {
    const saved = await prisma.event.upsert({
      where: { eventCode: ev.eventCode },
      update: {
        name: ev.name,
        description: ev.description,
        venue: ev.venue,
        category: ev.category,
        dateTime: ev.dateTime,
        ticketPrice: ev.ticketPrice,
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
