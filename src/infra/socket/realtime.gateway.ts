import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createAdapter } from '@socket.io/redis-adapter';
import Redis from 'ioredis';
import { Server, Socket } from 'socket.io';
import { RealtimeEvent, RealtimeEventName } from './realtime.events';

@WebSocketGateway({
  cors: { origin: '*', credentials: false },
  namespace: '/realtime',
})
export class RealtimeGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  afterInit(server: Server): void {
    const redisUrl = new URL(this.config.getOrThrow<string>('REDIS_URL'));
    const connection = {
      host: redisUrl.hostname,
      port: Number(redisUrl.port || '6379'),
      password: redisUrl.password ? decodeURIComponent(redisUrl.password) : undefined,
    };
    const pubClient = new Redis(connection);
    const subClient = pubClient.duplicate();
    const io =
      (
        server as Server & {
          server?: Server;
          adapter: (adapter: ReturnType<typeof createAdapter>) => void;
        }
      ).server ?? server;
    io.adapter(createAdapter(pubClient, subClient));
  }

  async handleConnection(client: Socket): Promise<void> {
    const token =
      (typeof client.handshake.auth?.token === 'string'
        ? client.handshake.auth.token
        : undefined) ?? client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!token) {
      client.disconnect(true);
      return;
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; role: string }>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
      });
      await client.join(`user:${payload.sub}`);
      await client.join(`role:${payload.role}`);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(_client: Socket): void {}

  emit<T>(name: RealtimeEventName, payload: T, rooms: string[] = []): void {
    const event: RealtimeEvent<T> = {
      name,
      payload,
      occurredAt: new Date().toISOString(),
    };
    if (rooms.length === 0) {
      this.server.emit(name, event);
      return;
    }
    for (const room of rooms) this.server.to(room).emit(name, event);
  }
}
