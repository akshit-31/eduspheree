import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:3001'],
    credentials: true,
  },
})
export class EventsGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger: Logger = new Logger('EventsGateway');

  constructor(private jwtService: JwtService) {}

  afterInit(server: Server) {
    this.logger.log('WebSocket Gateway Initialized');
  }

  async handleConnection(client: Socket, ...args: any[]) {
    try {
      // Try multiple token sources: auth object, authorization header, or cookie
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers['authorization']?.split(' ')[1] ||
        this.extractTokenFromCookie(client);

      if (!token) {
        // In development, allow anonymous connections (fail-open)
        this.logger.warn(`Client ${client.id} connected without auth token (anonymous)`);
        return;
      }
      
      const payload = this.jwtService.verify(token);
      client.data.user = payload;
      
      // Join user specific room
      client.join(`user:${payload.id}`);
      this.logger.log(`Client connected: ${client.id} (User: ${payload.id})`);
    } catch (error) {
      // Fail-open: allow socket to stay connected but without user context
      this.logger.warn(`Client ${client.id} connected with invalid token: ${error.message}`);
    }
  }

  private extractTokenFromCookie(client: Socket): string | null {
    const cookieHeader = client.handshake.headers?.cookie;
    if (!cookieHeader) return null;
    const match = cookieHeader.match(/token=([^;]+)/);
    return match ? match[1] : null;
  }

  handleDisconnect(client: Socket) {
    this.logger.log(`Client disconnected: ${client.id}`);
  }

  // Utility method to emit events to specific users
  notifyUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  // Utility method to emit events to a whole class/room
  notifyRoom(room: string, event: string, data: any) {
    this.server.to(room).emit(event, data);
  }
}
