import { Table, Column, Model, DataType, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'approval_requests',
  timestamps: true,
})
export class ApprovalRequest extends Model {
  @ApiProperty({ description: '审批ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '申请人ID' })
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

  @ApiProperty({ description: '申请类型' })
  @Column({
    type: DataType.ENUM('access', 'admin', 'export'),
    allowNull: false,
  })
  requestType: string;

  @ApiProperty({ description: '申请理由' })
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  reason: string;

  @ApiProperty({ description: '审批状态' })
  @Column({
    type: DataType.ENUM('pending', 'approved', 'rejected', 'cancelled'),
    defaultValue: 'pending',
  })
  status: string;

  @ApiProperty({ description: '审批人ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  approverId: number;

  @ApiProperty({ description: '审批意见' })
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  approvalComment: string;

  @ApiProperty({ description: '审批时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  approvedAt: Date;

  @ApiProperty({ description: '过期时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  expiresAt: Date;

  @ApiProperty({ description: '审批元数据' })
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