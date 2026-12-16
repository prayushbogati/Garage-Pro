import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PrismaModule } from '../../infra/prisma/prisma.module';
import { RedisModule } from '../../infra/redis/redis.module';
import { CodeSequenceModule } from '../../common/code-sequence/code-sequence.module';
import { OutboxModule } from '../../infra/outbox/outbox.module';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({}),
    PrismaModule,
    RedisModule,
    CodeSequenceModule,
    OutboxModule,
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService, JwtModule],
})
export class AuthModule {}
