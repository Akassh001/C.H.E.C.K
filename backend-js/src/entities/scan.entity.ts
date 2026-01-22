import { Entity, Column, PrimaryGeneratedColumn, OneToOne, JoinColumn } from 'typeorm';
import { Message } from './message.entity';

@Entity('scans')
export class Scan {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'message_id' })
  messageId: number;

  @Column('float', { name: 'risk_score', default: 0 })
  riskScore: number;

  @Column({ nullable: true })
  verdict: string;

  @Column({ name: 'ai_response', nullable: true })
  aiResponse: string;

  @OneToOne(() => Message, (message) => message.scan)
  @JoinColumn({ name: 'message_id' })
  message: Message;
}
