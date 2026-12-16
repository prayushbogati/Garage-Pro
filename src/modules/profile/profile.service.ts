import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { ChangePasswordDto, UpdateProfileDto } from './dto/profile.dto';

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async get(userId: string): Promise<{ data: Record<string, unknown> }> {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      include: { customer: true, mechanic: true },
    });
    if (!user)
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Unauthenticated' });
    const address = user.customer?.address ?? null;
    const city = user.customer?.city ?? null;
    return {
      data: {
        id: user.id,
        code: user.code,
        role: user.role,
        status: user.status,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        city,
        streetAddress: address,
      },
    };
  }

  async update(userId: string, dto: UpdateProfileDto): Promise<{ data: Record<string, unknown> }> {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      include: { customer: true },
    });
    if (!user)
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Unauthenticated' });
    if (dto.phone) {
      const existing = await this.prisma.db.user.findFirst({
        where: { phone: dto.phone, NOT: { id: userId } },
      });
      if (existing)
        throw new ConflictException({
          code: 'PHONE_ALREADY_EXISTS',
          message: 'Phone already exists',
        });
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(dto.fullName ? { fullName: dto.fullName.trim() } : {}),
          ...(dto.phone ? { phone: dto.phone.trim() } : {}),
        },
      });
      if (user.customer) {
        await tx.customer.update({
          where: { id: user.customer.id },
          data: {
            ...(dto.fullName ? { name: dto.fullName.trim() } : {}),
            ...(dto.phone ? { phone: dto.phone.trim() } : {}),
            ...(dto.city !== undefined ? { city: dto.city } : {}),
            ...(dto.streetAddress !== undefined ? { address: dto.streetAddress } : {}),
          },
        });
      }
    });
    return this.get(userId);
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ data: { changed: boolean } }> {
    const user = await this.prisma.db.user.findUnique({ where: { id: userId } });
    if (!user?.passwordHash)
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid password' });
    const valid = await argon2.verify(user.passwordHash, dto.currentPassword);
    if (!valid)
      throw new UnauthorizedException({ code: 'INVALID_CREDENTIALS', message: 'Invalid password' });
    const passwordHash = await argon2.hash(dto.newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { data: { changed: true } };
  }
}
