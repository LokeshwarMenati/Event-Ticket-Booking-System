import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError } from '../errors/AppError';

export const venueService = {
  async createVenue(input: {
    name: string;
    city: string;
    address?: string;
    totalCapacity: number;
  }) {
    const existing = await prisma.venue.findUnique({
      where: { name_city: { name: input.name, city: input.city } },
    });
    if (existing) {
      throw new ConflictError(
        'VENUE_ALREADY_EXISTS',
        `Venue "${input.name}" in ${input.city} already exists.`
      );
    }

    return prisma.venue.create({
      data: {
        name: input.name,
        city: input.city,
        address: input.address ?? null,
        totalCapacity: input.totalCapacity,
      },
    });
  },

  async listVenues() {
    return prisma.venue.findMany({
      orderBy: [{ city: 'asc' }, { name: 'asc' }],
    });
  },

  async getVenueById(id: string) {
    const venue = await prisma.venue.findUnique({ where: { id } });
    if (!venue) {
      throw new NotFoundError('Venue not found.', 'VENUE_NOT_FOUND');
    }
    return venue;
  },
};
