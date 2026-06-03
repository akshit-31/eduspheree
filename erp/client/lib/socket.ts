import { io, Socket } from 'socket.io-client';
import { SERVER_BASE_URL } from './api/apiConfig';

const SOCKET_URL = SERVER_BASE_URL || 'http://localhost:5003';

class SocketService {
    private socket: Socket | null = null;

    connect() {
        if (!this.socket) {
            this.socket = io(SOCKET_URL, {
                withCredentials: true,
                autoConnect: true,
                transports: ['polling', 'websocket']
            });

        }
        return this.socket;
    }

    joinTrip(tripId: string) {
        const s = this.connect();
        if (s) {
            s.emit('join_trip', { tripId });

        }
    }

    leaveTrip(tripId: string) {
        if (this.socket) {
            this.socket.emit('leave_trip', { tripId });
        }
    }

    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
    }
}

export const socketService = new SocketService();
