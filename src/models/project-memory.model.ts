import { Table, Column, Model, DataType, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'project_memories',
  timestamps: true,
})
export class ProjectMemory extends Model {
  @ApiProperty({ description: '记忆ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '项目ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: false,
  })
  projectId: number;

  @ApiProperty({ description: '记忆类型' })
  @Column({
    type: DataType.ENUM('summary', 'structure', 'pattern', 'issue', 'custom'),
    allowNull: false,
  })
  memoryType: string;

  @ApiProperty({ description: '记忆内容' })
  @Column({
    type: DataType.TEXT,
    allowNull: false,
  })
  content: string;

  @ApiProperty({ description: '相关文件路径' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  relatedFiles: string[];

  @ApiProperty({ description: '重要性分数' })
  @Column({
    type: DataType.FLOAT,
    defaultValue: 0.5,
  })
  importanceScore: number;

  @ApiProperty({ description: '访问次数' })
  @Column({
    type: DataType.INTEGER,
    defaultValue: 0,
  })
  accessCount: number;

  @ApiProperty({ description: '最后访问时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  lastAccessedAt: Date;

  @ApiProperty({ description: '记忆元数据' })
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