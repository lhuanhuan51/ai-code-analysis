import { Table, Column, Model, DataType, HasMany, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'users',
  timestamps: true,
})
export class User extends Model {
  @ApiProperty({ description: '用户ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '用户名' })
  @Column({
    type: DataType.STRING(50),
    allowNull: false,
    unique: true,
  })
  username: string;

  @ApiProperty({ description: '邮箱' })
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
    unique: true,
  })
  email: string;

  @ApiProperty({ description: '密码哈希' })
  @Column({
    type: DataType.STRING(255),
    allowNull: false,
  })
  passwordHash: string;

  @ApiProperty({ description: '显示名称' })
  @Column({
    type: DataType.STRING(100),
    allowNull: true,
  })
  displayName: string;

  @ApiProperty({ description: '头像URL' })
  @Column({
    type: DataType.STRING(500),
    allowNull: true,
  })
  avatarUrl: string;

  @ApiProperty({ description: '角色' })
  @Column({
    type: DataType.ENUM('admin', 'user', 'viewer'),
    defaultValue: 'user',
  })
  role: string;

  @ApiProperty({ description: '状态' })
  @Column({
    type: DataType.ENUM('active', 'inactive', 'pending'),
    defaultValue: 'active',
  })
  status: string;

  @ApiProperty({ description: 'API Token' })
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  apiToken: string;

  @ApiProperty({ description: '最后登录时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  lastLoginAt: Date;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}