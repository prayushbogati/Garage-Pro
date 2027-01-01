import {
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  UnauthorizedException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomUUID } from 'node:crypto';
import { AuthProvider, Role, UserStatus } from '@prisma/client';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { RedisService } from '../../infra/redis/redis.service';
import { CodeSequenceService } from '../../common/code-sequence/code-sequence.service';
import { OutboxService } from '../../infra/outbox/outbox.service';
import { RealtimeGateway } from '../../infra/socket/realtime.gateway';
import { NotificationEmitterService } from '../notifications/notification-emitter.service';
import {
  CompleteProfileDto,
  ForgotPasswordDto,
  LoginDto,
  ResetPasswordDto,
  SignupDto,
} from './dto/auth.dto';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly codes: CodeSequenceService,
    private readonly outbox: OutboxService,
    private readonly realtime: RealtimeGateway,
    private readonly notifications: NotificationEmitterService,
  ) {}

  async signup(dto: SignupDto): Promise<{ data: { status: UserStatus; message: string } }> {
    if (dto.password !== dto.confirmPassword) {
      throw new UnprocessableEntityException({
        code: 'VALIDATION_FAILED',
        message: 'Passwords do not match',
        details: [
          { field: 'confirmPassword', code: 'MISMATCH', message: 'Passwords do not match' },
        ],
      });
    }
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone.trim();

    const [emailUser, phoneUser] = await Promise.all([
      this.prisma.db.user.findFirst({ where: { email } }),
      this.prisma.db.user.findFirst({ where: { phone } }),
    ]);
    if (emailUser)
      throw new ConflictException({
        code: 'EMAIL_ALREADY_EXISTS',
        message: 'Email already exists',
      });
    if (phoneUser)
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Phone already exists',
      });

    const passwordHash = await argon2.hash(dto.password);
    const status: UserStatus = dto.role === 'MECHANIC' ? 'PENDING_APPROVAL' : 'ACTIVE';

    const user = await this.prisma.$transaction(async (tx) => {
      const { code } = await this.codes.next(tx, 'USR');
      const created = await tx.user.create({
        data: {
          code,
          role: dto.role as Role,
          status,
          fullName: dto.fullName.trim(),
          email,
          phone,
          passwordHash,
          profileComplete: true,
        },
      });
      if (dto.role === 'CUSTOMER') {
        await tx.customer.create({
          data: {
            code: (await this.codes.next(tx, 'CUS')).code,
            userId: created.id,
            name: dto.fullName.trim(),
            phone,
            email,
          },
        });
      }
      return created;
    });

    // Emit approval.requested event for mechanic signups
    if (dto.role === 'MECHANIC') {
      this.realtime.emit(
        'approval.requested',
        {
          userId: user.id,
          code: user.code,
          fullName: user.fullName,
          email: user.email,
          phone: user.phone,
        },
        ['role:ADMIN'],
      );
      // Create in-app notification for admins
      const admins = await this.prisma.db.user.findMany({
        where: { role: 'ADMIN', status: 'ACTIVE', deletedAt: null },
        select: { id: true },
      });
      for (const admin of admins) {
        await this.notifications.create(
          admin.id,
          'approval.requested',
          'New mechanic signup',
          `Mechanic ${user.fullName} (${user.code}) is awaiting approval.`,
          { userId: user.id, code: user.code },
        );
      }
    }

    return {
      data: {
        status,
        message:
          status === 'PENDING_APPROVAL'
            ? 'Signup received. Awaiting mechanic approval.'
            : 'Signup successful.',
      },
    };
  }

  async login(dto: LoginDto): Promise<AuthTokens> {
    const email = dto.email.trim().toLowerCase();
    const key = `login-rate:${email}`;
    const attempts = await this.redis.client.incr(key);
    if (attempts === 1) await this.redis.client.expire(key, 900);
    if (attempts > 5)
      throw new HttpException({ code: 'RATE_LIMITED', message: 'Too many login attempts' }, 429);

    const user = await this.prisma.db.user.findFirst({ where: { email } });
    if (!user?.passwordHash) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }
    const valid = await argon2.verify(user.passwordHash, dto.password);
    if (!valid) {
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }
    await this.redis.client.del(key);
    this.assertCanLogin(user);

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });
    return this.issueTokens(user.id, user.role, user.status, Boolean(dto.rememberMe));
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: { sub: string };
    try {
      payload = await this.jwt.verifyAsync<{ sub: string }>(refreshToken, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
      });
    } catch {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Refresh token is invalid or expired',
      });
    }

    const tokenHash = this.hash(refreshToken);
    const stored = await this.prisma.db.refreshToken.findUnique({ where: { tokenHash } });
    if (!stored || stored.userId !== payload.sub) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Refresh token is invalid or expired',
      });
    }

    if (stored.revokedAt) {
      const graceSeconds = 10;
      const activeFamilyToken = await this.prisma.db.refreshToken.findFirst({
        where: { familyId: stored.familyId, revokedAt: null },
        select: { id: true },
      });
      if (!activeFamilyToken) {
        throw new UnauthorizedException({
          code: 'REFRESH_TOKEN_INVALID',
          message: 'Refresh token is invalid or revoked',
        });
      }
      if ((Date.now() - stored.revokedAt.getTime()) / 1000 <= graceSeconds) {
        const user = await this.prisma.db.user.findUnique({ where: { id: stored.userId } });
        if (!user)
          throw new UnauthorizedException({
            code: 'REFRESH_TOKEN_INVALID',
            message: 'Refresh token is invalid',
          });
        this.assertCanLogin(user);
        return this.issueTokens(user.id, user.role, user.status, false, stored.familyId);
      }
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_REUSED',
        message: 'Refresh token reuse detected',
      });
    }

    if (stored.expiresAt < new Date()) {
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Refresh token is expired',
      });
    }

    const user = await this.prisma.db.user.findUnique({ where: { id: stored.userId } });
    if (!user)
      throw new UnauthorizedException({
        code: 'REFRESH_TOKEN_INVALID',
        message: 'Refresh token is invalid',
      });
    this.assertCanLogin(user);

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    return this.issueTokens(user.id, user.role, user.status, false, stored.familyId);
  }

  async logout(refreshToken?: string): Promise<{ data: { revoked: boolean } }> {
    if (!refreshToken) return { data: { revoked: false } };
    const stored = await this.prisma.db.refreshToken.findUnique({
      where: { tokenHash: this.hash(refreshToken) },
    });
    if (stored) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId },
        data: { revokedAt: new Date() },
      });
    }
    return { data: { revoked: true } };
  }

  async me(userId: string): Promise<Record<string, unknown>> {
    const user = await this.prisma.db.user.findUnique({
      where: { id: userId },
      include: { customer: true, mechanic: true },
    });
    if (!user)
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Unauthenticated' });
    return {
      id: user.id,
      code: user.code,
      role: user.role,
      status: user.status,
      fullName: user.fullName,
      email: user.email,
      phone: user.phone,
      profileComplete: user.profileComplete,
      customer: user.customer ? { id: user.customer.id, code: user.customer.code } : null,
      mechanic: user.mechanic ? { id: user.mechanic.id, code: user.mechanic.code } : null,
    };
  }

  async completeProfile(
    userId: string,
    dto: CompleteProfileDto,
  ): Promise<{ data: Record<string, unknown> }> {
    const phone = dto.phone.trim();
    const existing = await this.prisma.db.user.findFirst({ where: { phone } });
    if (existing && existing.id !== userId) {
      throw new ConflictException({
        code: 'PHONE_ALREADY_EXISTS',
        message: 'Phone already exists',
      });
    }
    await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({ where: { id: userId } });
      if (!user)
        throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'Unauthenticated' });
      await tx.user.update({
        where: { id: userId },
        data: {
          phone,
          fullName: dto.fullName?.trim() || user.fullName,
          profileComplete: true,
        },
      });
      const customer = await tx.customer.findUnique({ where: { userId } });
      if (customer) {
        await tx.customer.update({
          where: { id: customer.id },
          data: {
            phone,
            name: dto.fullName?.trim() || customer.name,
            city: dto.city,
            address: dto.streetAddress,
          },
        });
      } else {
        await tx.customer.create({
          data: {
            code: (await this.codes.next(tx, 'CUS')).code,
            userId,
            name: dto.fullName?.trim() || user.fullName,
            phone,
            email: user.email,
            city: dto.city,
            address: dto.streetAddress,
          },
        });
      }
    });
    return { data: await this.me(userId) };
  }

  async forgotPassword(dto: ForgotPasswordDto): Promise<{ data: { sent: boolean } }> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.db.user.findFirst({ where: { email } });
    if (user?.status === 'ACTIVE') {
      const token = randomUUID();
      const ttl = this.config.getOrThrow<number>('PASSWORD_RESET_TTL_SECONDS');
      await this.redis.client.set(`password-reset:${token}`, user.id, 'EX', Number(ttl));
      await this.prisma.$transaction((tx) =>
        this.outbox.add(tx, {
          type: 'auth.password_reset_requested',
          aggregateType: 'User',
          aggregateId: user.id,
          payload: { userId: user.id, email, resetToken: token },
        }),
      );
    }
    return { data: { sent: true } };
  }

  async resetPassword(dto: ResetPasswordDto): Promise<{ data: { reset: boolean } }> {
    let userId = await this.redis.client.getdel(`password-reset:${dto.token}`);
    if (!userId) {
      userId = await this.redis.client.getdel(`invite:${dto.token}`);
    }
    if (!userId)
      throw new UnauthorizedException({
        code: 'TOKEN_INVALID',
        message: 'Reset token is invalid or expired',
      });
    const passwordHash = await argon2.hash(dto.newPassword);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
    return { data: { reset: true } };
  }

  async socialLogin(
    provider: AuthProvider,
    providerUserId: string,
    email: string,
    fullName: string,
    phone?: string,
  ): Promise<{ data: AuthTokens }> {
    const normalizedEmail = email.trim().toLowerCase();
    const oauth = await this.prisma.db.oAuthAccount
      .findUnique({
        where: { provider_providerUserId: { provider, providerUserId } },
        include: { user: true },
      })
      .catch(() => null);
    if (oauth) {
      this.assertCanLogin(oauth.user);
      return {
        data: await this.issueTokens(oauth.user.id, oauth.user.role, oauth.user.status, false),
      };
    }

    let user = await this.prisma.db.user.findFirst({ where: { email: normalizedEmail } });
    if (!user) {
      await this.prisma.$transaction(async (tx) => {
        const { code } = await this.codes.next(tx, 'USR');
        user = await tx.user.create({
          data: {
            code,
            role: 'CUSTOMER',
            status: 'ACTIVE',
            fullName,
            email: normalizedEmail,
            phone: phone?.trim() || null,
            profileComplete: Boolean(phone?.trim()),
            emailVerifiedAt: new Date(),
          },
        });
        await tx.oAuthAccount.create({ data: { userId: user.id, provider, providerUserId } });
        if (phone?.trim()) {
          await tx.customer.create({
            data: {
              code: (await this.codes.next(tx, 'CUS')).code,
              userId: user.id,
              name: fullName,
              phone: phone.trim(),
              email: normalizedEmail,
            },
          });
        }
      });
    } else {
      await this.prisma.oAuthAccount.create({
        data: { userId: user.id, provider, providerUserId },
      });
    }
    if (!user)
      throw new UnauthorizedException({ code: 'UNAUTHENTICATED', message: 'OAuth login failed' });
    this.assertCanLogin(user);
    return { data: await this.issueTokens(user.id, user.role, user.status, false) };
  }

  private assertCanLogin(user: { status: UserStatus }): void {
    if (user.status === 'PENDING_APPROVAL') {
      throw new ForbiddenException({
        code: 'ACCOUNT_PENDING_APPROVAL',
        message: 'Account pending approval',
      });
    }
    if (user.status === 'REJECTED') {
      throw new ForbiddenException({ code: 'ACCOUNT_REJECTED', message: 'Account rejected' });
    }
    if (user.status === 'SUSPENDED') {
      throw new ForbiddenException({ code: 'ACCOUNT_SUSPENDED', message: 'Account suspended' });
    }
  }

  private async issueTokens(
    userId: string,
    role: Role,
    status: UserStatus,
    rememberMe: boolean,
    familyId: string = randomUUID(),
  ): Promise<AuthTokens> {
    const accessExpires = Number(this.config.getOrThrow<number>('JWT_ACCESS_TTL_SECONDS'));
    const refreshExpires = rememberMe
      ? Number(this.config.getOrThrow<number>('JWT_REMEMBER_TTL_SECONDS'))
      : Number(this.config.getOrThrow<number>('JWT_REFRESH_TTL_SECONDS'));
    const accessToken = await this.jwt.signAsync(
      { sub: userId, role, status },
      { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'), expiresIn: accessExpires },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: userId, familyId, jti: randomUUID() },
      { secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'), expiresIn: refreshExpires },
    );
    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hash(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + refreshExpires * 1000),
      },
    });
    return { accessToken, refreshToken, expiresIn: accessExpires };
  }

  private hash(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }
}
