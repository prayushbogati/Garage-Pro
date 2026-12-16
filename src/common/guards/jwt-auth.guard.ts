import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../infra/prisma/prisma.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const header = request.headers.authorization as string | undefined;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required',
      });
    }

    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; role: string; status: string }>(
        header.slice(7),
        { secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET') },
      );
      const user = await this.prisma.db.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.deletedAt) {
        throw new UnauthorizedException({ code: 'TOKEN_INVALID', message: 'Invalid access token' });
      }
      if (user.status === 'SUSPENDED') {
        throw new UnauthorizedException({
          code: 'ACCOUNT_SUSPENDED',
          message: 'Account suspended',
        });
      }
      if (user.status === 'REJECTED') {
        throw new UnauthorizedException({ code: 'ACCOUNT_REJECTED', message: 'Account rejected' });
      }
      if (user.status === 'PENDING_APPROVAL') {
        throw new UnauthorizedException({
          code: 'ACCOUNT_PENDING_APPROVAL',
          message: 'Account pending approval',
        });
      }
      request.user = user;
      return true;
    } catch (error) {
      if (error instanceof UnauthorizedException) throw error;
      if (error instanceof Error && error.name === 'TokenExpiredError') {
        throw new UnauthorizedException({ code: 'TOKEN_EXPIRED', message: 'Access token expired' });
      }
      throw new UnauthorizedException({ code: 'TOKEN_INVALID', message: 'Invalid access token' });
    }
  }
}
