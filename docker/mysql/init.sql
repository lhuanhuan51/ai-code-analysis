-- AI代码分析平台数据库初始化脚本

-- 创建数据库（如果不存在）
CREATE DATABASE IF NOT EXISTS ai_code_analysis CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE ai_code_analysis;

-- 用户表
CREATE TABLE IF NOT EXISTS users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL UNIQUE,
  email VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(100),
  avatar_url VARCHAR(500),
  role ENUM('admin', 'user', 'viewer') DEFAULT 'user',
  status ENUM('active', 'inactive', 'pending') DEFAULT 'active',
  api_token VARCHAR(255),
  last_login_at DATETIME,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_email (email),
  INDEX idx_users_username (username),
  INDEX idx_users_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 项目表
CREATE TABLE IF NOT EXISTS projects (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  repository_url VARCHAR(500) NOT NULL,
  gitlab_project_id INT,
  default_branch VARCHAR(100) DEFAULT 'main',
  access_token VARCHAR(255),
  status ENUM('active', 'archived', 'disabled') DEFAULT 'active',
  memory_summary TEXT,
  last_scan_at DATETIME,
  additional_dirs JSON,
  config JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_projects_status (status),
  INDEX idx_projects_repository (repository_url(255))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天会话表
CREATE TABLE IF NOT EXISTS chat_sessions (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  project_id INT NOT NULL,
  title VARCHAR(200),
  status ENUM('active', 'archived', 'deleted') DEFAULT 'active',
  message_count INT DEFAULT 0,
  last_message_at DATETIME,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  INDEX idx_chat_sessions_user (user_id),
  INDEX idx_chat_sessions_project (project_id),
  INDEX idx_chat_sessions_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 聊天消息表
CREATE TABLE IF NOT EXISTS chat_messages (
  id INT PRIMARY KEY AUTO_INCREMENT,
  session_id INT NOT NULL,
  sender_type ENUM('user', 'assistant', 'system') NOT NULL,
  content TEXT NOT NULL,
  message_type ENUM('text', 'image', 'code', 'file') DEFAULT 'text',
  attachments JSON,
  ai_engine VARCHAR(50),
  processing_time INT,
  token_usage JSON,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE,
  INDEX idx_chat_messages_session (session_id),
  INDEX idx_chat_messages_sender (sender_type),
  INDEX idx_chat_messages_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 项目记忆表
CREATE TABLE IF NOT EXISTS project_memories (
  id INT PRIMARY KEY AUTO_INCREMENT,
  project_id INT NOT NULL,
  memory_type ENUM('summary', 'structure', 'pattern', 'issue', 'custom') NOT NULL,
  content TEXT NOT NULL,
  related_files JSON,
  importance_score FLOAT DEFAULT 0.5,
  access_count INT DEFAULT 0,
  last_accessed_at DATETIME,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  INDEX idx_project_memories_project (project_id),
  INDEX idx_project_memories_type (memory_type),
  INDEX idx_project_memories_importance (importance_score)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 权限审批表
CREATE TABLE IF NOT EXISTS approval_requests (
  id INT PRIMARY KEY AUTO_INCREMENT,
  user_id INT NOT NULL,
  project_id INT NOT NULL,
  request_type ENUM('access', 'admin', 'export') NOT NULL,
  reason TEXT,
  status ENUM('pending', 'approved', 'rejected', 'cancelled') DEFAULT 'pending',
  approver_id INT,
  approval_comment TEXT,
  approved_at DATETIME,
  expires_at DATETIME,
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (approver_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_approval_requests_user (user_id),
  INDEX idx_approval_requests_project (project_id),
  INDEX idx_approval_requests_status (status),
  INDEX idx_approval_requests_approver (approver_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 飞书机器人表
CREATE TABLE IF NOT EXISTS feishu_bots (
  id INT PRIMARY KEY AUTO_INCREMENT,
  chat_id VARCHAR(100) NOT NULL UNIQUE,
  chat_name VARCHAR(200),
  project_id INT NOT NULL,
  status ENUM('active', 'inactive', 'disabled') DEFAULT 'active',
  config JSON,
  last_active_at DATETIME,
  message_count INT DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  INDEX idx_feishu_bots_chat (chat_id),
  INDEX idx_feishu_bots_project (project_id),
  INDEX idx_feishu_bots_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 插入默认管理员用户（密码: admin123）
INSERT INTO users (username, email, password_hash, display_name, role, status) VALUES
('admin', 'admin@example.com', '$2b$10$YourHashedPasswordHere', '系统管理员', 'admin', 'active')
ON DUPLICATE KEY UPDATE username=username;

-- 插入示例项目
INSERT INTO projects (name, description, repository_url, default_branch, status) VALUES
('示例项目', '这是一个示例项目，用于演示AI代码分析功能', 'https://gitlab.com/example/repo.git', 'main', 'active')
ON DUPLICATE KEY UPDATE name=name;