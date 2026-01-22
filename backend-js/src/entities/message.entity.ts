import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, OneToOne } from 'typeorm';
import { Scan } from './scan.entity';
import { Feedback } from './feedback.entity';

@Entity('messages')
export class Message {
  @PrimaryGeneratedColumn()
  id: number;

  @Column()
  channel: string;

  @Column()
  message: string;

  @CreateDateColumn({ name: 'timestamp' })
  timestamp: Date;

  @OneToOne(() => Scan, (scan) => scan.message)
  scan: Scan;

  @OneToOne(() => Feedback, (feedback) => feedback.message)
  feedback: Feedback;
}
