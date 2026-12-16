import { Body, Controller, ForbiddenException, Get, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AuthProvider } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { AuthService } from './auth.service';
import {
  CompleteProfileDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshDto,
  ResetPasswordDto,
  SignupDto,
} from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post('signup')
  @ApiOperation({ summary: 'Register a customer or mechanic' })
  signup(@Body() dto: SignupDto) {
    return this.auth.signup(dto);
  }

  @Public()
  @Post('login')
  login(@Body() dto: LoginDto): Promise<unknown> {
    return this.auth.login(dto);
  }

  @Public()
  @Post('refresh')
  refresh(@Body() dto: RefreshDto): Promise<unknown> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Post('logout')
  @Public()
  @ApiBearerAuth()
  logout(@Body() dto: LogoutDto) {
    return this.auth.logout(dto.refreshToken);
  }

  @Public()
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto);
  }

  @Public()
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Get('me')
  @ApiBearerAuth()
  async me(@CurrentUser() user: { id: string }) {
    return { data: await this.auth.me(user.id) };
  }

  @Post('complete-profile')
  @ApiBearerAuth()
  completeProfile(@CurrentUser() user: { id: string }, @Body() dto: CompleteProfileDto) {
    return this.auth.completeProfile(user.id, dto);
  }

  @Public()
  @Get('google')
  google(@Req() request: { res: { redirect: (url: string) => void } }) {
    if (this.config.getOrThrow<string>('GOOGLE_AUTH_ENABLED') !== 'true') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Google authentication is disabled',
      });
    }
    const callback = this.config.getOrThrow<string>('GOOGLE_CALLBACK_URL');
    request.res.redirect(callback);
  }

  @Public()
  @Get('google/callback')
  googleCallback(@Req() request: { query: Record<string, string | undefined> }): Promise<unknown> {
    if (this.config.getOrThrow<string>('GOOGLE_AUTH_ENABLED') !== 'true') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Google authentication is disabled',
      });
    }
    return this.auth.socialLogin(
      'GOOGLE' as AuthProvider,
      request.query.providerUserId ?? 'google-unavailable',
      request.query.email ?? '',
      request.query.fullName ?? 'Google Customer',
      request.query.phone,
    );
  }

  @Public()
  @Get('facebook')
  facebook(@Req() request: { res: { redirect: (url: string) => void } }) {
    if (this.config.getOrThrow<string>('FACEBOOK_AUTH_ENABLED') !== 'true') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Facebook authentication is disabled',
      });
    }
    const callback = this.config.getOrThrow<string>('FACEBOOK_CALLBACK_URL');
    request.res.redirect(callback);
  }

  @Public()
  @Get('facebook/callback')
  facebookCallback(
    @Req() request: { query: Record<string, string | undefined> },
  ): Promise<unknown> {
    if (this.config.getOrThrow<string>('FACEBOOK_AUTH_ENABLED') !== 'true') {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: 'Facebook authentication is disabled',
      });
    }
    return this.auth.socialLogin(
      'FACEBOOK' as AuthProvider,
      request.query.providerUserId ?? 'facebook-unavailable',
      request.query.email ?? '',
      request.query.fullName ?? 'Facebook Customer',
      request.query.phone,
    );
  }
}
