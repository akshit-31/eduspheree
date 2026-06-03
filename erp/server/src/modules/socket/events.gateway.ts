import {
  WebSocketGateway,
  WebSocketServer,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Logger } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';

@WebSocketGateway({
  cors: {
    origin: process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : ['http://localhost:3000', 'http://localhost:3001', 'http://localhost:3003', 'https://test-edu-jet.vercel.app'],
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
      const token =
        client.handshake.auth?.token ||
        client.handshake.headers['authorization']?.split(' ')[1] ||
        this.extractTokenFromCookie(client);

      if (!token) {
        this.logger.warn(`Client ${client.id} connected without auth token (anonymous)`);
        return;
      }

      const payload = this.jwtService.verify(token);
      client.data.user = payload;

      // Join user-specific room
      client.join(`user:${payload.id}`);

      // Join role-based community room
      const role: string = (payload.role || '').toLowerCase();
      const audienceMap: Record<string, string[]> = {
        super_admin: ['community:all', 'community:teachers', 'community:students', 'community:parents', 'community:class_specific'],
        admin: ['community:all', 'community:teachers', 'community:students', 'community:parents', 'community:class_specific'],
        teacher: ['community:all', 'community:teachers', 'community:students', 'community:class_specific'],
        student: ['community:all', 'community:students'],
        parent: ['community:all', 'community:parents'],
        librarian: ['community:all'],
        accountant: ['community:all'],
        hr_manager: ['community:all'],
      };
      const rooms = audienceMap[role] || ['community:all'];
      rooms.forEach((room) => client.join(room));

      this.logger.log(`Client connected: ${client.id} (User: ${payload.id}, Role: ${role})`);
    } catch (error) {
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

  // ─── Join a specific post room (for real-time comments) ───────────────────
  @SubscribeMessage('join_post')
  handleJoinPost(@MessageBody() postId: string, @ConnectedSocket() client: Socket) {
    client.join(`post:${postId}`);
    this.logger.debug(`Client ${client.id} joined post room: post:${postId}`);
  }

  @SubscribeMessage('leave_post')
  handleLeavePost(@MessageBody() postId: string, @ConnectedSocket() client: Socket) {
    client.leave(`post:${postId}`);
  }

  // ─── User and Dashboard room handlers ─────────────────────────────────────
  @SubscribeMessage('join_user')
  handleJoinUser(@MessageBody() userId: string, @ConnectedSocket() client: Socket) {
    client.join(`user:${userId}`);
    this.logger.debug(`Client ${client.id} explicitly joined user room: user:${userId}`);
  }

  @SubscribeMessage('join_dashboard')
  handleJoinDashboard(@MessageBody() role: string, @ConnectedSocket() client: Socket) {
    const audienceMap: Record<string, string[]> = {
      super_admin: ['community:all', 'community:teachers', 'community:students', 'community:parents', 'community:class_specific'],
      admin: ['community:all', 'community:teachers', 'community:students', 'community:parents', 'community:class_specific'],
      teacher: ['community:all', 'community:teachers', 'community:students', 'community:class_specific'],
      student: ['community:all', 'community:students'],
      parent: ['community:all', 'community:parents'],
      librarian: ['community:all'],
      accountant: ['community:all'],
      hr_manager: ['community:all'],
    };
    const rooms = audienceMap[role?.toLowerCase()] || ['community:all'];
    rooms.forEach((room) => client.join(room));
    this.logger.debug(`Client ${client.id} explicitly joined dashboard role rooms for ${role}`);
  }

  // ─── Utility methods ──────────────────────────────────────────────────────

  /** Emit to a specific user's room */
  notifyUser(userId: string, event: string, data: any) {
    this.server.to(`user:${userId}`).emit(event, data);
  }

  /** Emit to a named room (community audience rooms, post rooms, etc.) */
  notifyRoom(room: string, event: string, data: any) {
    this.server.to(room).emit(event, data);
  }
}

