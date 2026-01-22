import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, OneToOne, JoinColumn } from 'typeorm';
import { Message } from './message.entity';

@Entity('feedback')
export class Feedback {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ name: 'message_id' })
  messageId: number;

  @Column({ name: 'actual_label', nullable: true })
  actualLabel: string;

  @Column({ nullable: true })
  notes: string;

  @CreateDateColumn({ name: 'submitted_at' })
  submittedAt: Date;

  @OneToOne(() => Message, (message) => message.feedback)
  @JoinColumn({ name: 'message_id' })
  message: Message;
}
