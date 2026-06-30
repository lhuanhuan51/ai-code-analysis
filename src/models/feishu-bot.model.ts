import { Table, Column, Model, DataType, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'feishu_bots',
  timestamps: true,
})
export class FeishuBot extends Model {
  @ApiProperty({ description: '机器人ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '飞书群ID' })
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
  })
  chatId: string;

  @ApiProperty({ description: '飞书群名称' })
  @Column({
    type: DataType.STRING(200),
    allowNull: true,
  })
  chatName: string;

  @ApiProperty({ description: '关联项目ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  projectId: number;

  @ApiProperty({ description: '机器人状态' })
  @Column({
    type: DataType.ENUM('active', 'inactive', 'disabled'),
    defaultValue: 'active',
  })
  status: string;

  @ApiProperty({ description: '机器人配置' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  config: object;

  @ApiProperty({ description: '最后活跃时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  lastActiveAt: Date;

  @ApiProperty({ description: '消息计数' })
  @Column({
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  messageCount: number;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}