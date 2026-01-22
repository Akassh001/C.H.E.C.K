import {
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { OracleService } from './oracle.service';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
  namespace: 'oracle',
})
export class OracleGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  constructor(private readonly oracleService: OracleService) { }

  handleConnection(client: any) {
    console.log(`Oracle Interface Connected: ${client.id}`);
    client.emit('connection_ack', { status: 'Oracle Online' });
  }

  handleDisconnect(client: any) {
    console.log(`Oracle Interface Disconnected: ${client.id}`);
  }

  @SubscribeMessage('command')
  handleCommand(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { text: string },
  ): void {
    console.log(`Received command: ${payload.text}`);
    if (this.oracleService) {
      const response = this.oracleService.processCommand(payload.text);

      // Simulate a small "processing" delay for effect
      setTimeout(() => {
        client.emit('oracle_response', response);
      }, 500);
    } else {
      console.error('OracleService not initialized');
    }
  }
}
