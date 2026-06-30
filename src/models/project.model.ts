import { Table, Column, Model, DataType, HasMany, CreatedAt, UpdatedAt } from 'sequelize-typescript';
import { ApiProperty } from '@nestjs/swagger';

@Table({
  tableName: 'projects',
  timestamps: true,
})
export class Project extends Model {
  @ApiProperty({ description: '项目ID' })
  @Column({
    type: DataType.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  })
  id: number;

  @ApiProperty({ description: '项目名称' })
  @Column({
    type: DataType.STRING(100),
    allowNull: false,
  })
  name: string;

  @ApiProperty({ description: '项目描述' })
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  description: string;

  @ApiProperty({ description: 'GitLab仓库URL' })
  @Column({
    type: DataType.STRING(500),
    allowNull: false,
  })
  repositoryUrl: string;

  @ApiProperty({ description: 'GitLab项目ID' })
  @Column({
    type: DataType.INTEGER,
    allowNull: true,
  })
  gitlabProjectId: number;

  @ApiProperty({ description: '默认分支' })
  @Column({
    type: DataType.STRING(100),
    defaultValue: 'main',
  })
  defaultBranch: string;

  @ApiProperty({ description: '项目访问Token' })
  @Column({
    type: DataType.STRING(255),
    allowNull: true,
  })
  accessToken: string;

  @ApiProperty({ description: '项目状态' })
  @Column({
    type: DataType.ENUM('active', 'archived', 'disabled'),
    defaultValue: 'active',
  })
  status: string;

  @ApiProperty({ description: '项目记忆摘要' })
  @Column({
    type: DataType.TEXT,
    allowNull: true,
  })
  memorySummary: string;

  @ApiProperty({ description: '最后扫描时间' })
  @Column({
    type: DataType.DATE,
    allowNull: true,
  })
  lastScanAt: Date;

  @ApiProperty({ description: '附加目录' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  additionalDirs: string[];

  @ApiProperty({ description: '项目配置' })
  @Column({
    type: DataType.JSON,
    allowNull: true,
  })
  config: object;

  @CreatedAt
  createdAt: Date;

  @UpdatedAt
  updatedAt: Date;
}