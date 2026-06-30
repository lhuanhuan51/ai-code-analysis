import { Table, Column, Model, DataType, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'chat_messages',
  timestamps: true,
})
export class ChatMessage extends Model {
  @ApiProperty({ description: '消息ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '会话ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  sessionId: number;

  @ApiProperty({ description: '发送者类型' })
  @Column({
    type: DataType.ENUM('user', 'assistant', 'system'),
    allowNull: false,
  })
  senderType: string;

  @ApiProperty({ description: '消息内容' })
  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  content: string;

  @ApiProperty({ description: '消息类型' })
  @Column({
    type: DataType.ENUM('text', 'image', 'code', 'file'),
    defaultValue: 'text',
  })
  messageType: string;

  @ApiProperty({ description: '附件信息' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  attachments: object[];

  @ApiProperty({ description: 'AI引擎' })
  @Column({
    type: DataType.STRING(50),
    allowNull: true,
  })
  aiEngine: string;

  @ApiProperty({ description: '处理时间(ms)' })
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  processingTime: number;

  @ApiProperty({ description: 'Token使用量' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  tokenUsage: object;

  @ApiProperty({ description: '消息元数据' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  metadata: object;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}