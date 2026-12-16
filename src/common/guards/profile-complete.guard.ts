import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

@Injectable()
export class ProfileCompleteGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const user = request.user as { profileComplete?: boolean } | undefined;
    if (user && user.profileComplete === false) {
      const path = String(request.originalUrl ?? request.url ?? '');
      if (
        path.includes('/auth/me') ||
        path.includes('/auth/complete-profile') ||
        path.includes('/auth/refresh') ||
        path.includes('/auth/logout')
      )
        return true;
      throw new ForbiddenException({
        code: 'PROFILE_INCOMPLETE',
        message: 'Complete your profile first',
      });
    }
    return true;
  }
}
