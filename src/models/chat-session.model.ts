import { Table, Column, Model, DataType, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'chat_sessions',
  timestamps: true,
})
export class ChatSession extends Model {
  @ApiProperty({ description: '会话ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '用户ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  userId: number;

  @ApiProperty({ description: '项目ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  projectId: number;

  @ApiProperty({ description: '会话标题' })
  @Column({
    type: DataType.STRING(200),
    allowNull: true,
  })
  title: string;

  @ApiProperty({ description: '会话状态' })
  @Column({
    type: DataType.ENUM('active', 'archived', 'deleted'),
    defaultValue: 'active',
  })
  status: string;

  @ApiProperty({ description: '消息数量' })
  @Column({
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  messageCount: number;

  @ApiProperty({ description: '最后消息时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  lastMessageAt: Date;

  @ApiProperty({ description: '会话元数据' })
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