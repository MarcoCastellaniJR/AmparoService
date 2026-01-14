-- Full DB dump for 'fabrica' (schema + data)
-- Generated from project db_estrutura on local workspace
-- Import on destination with: mysql -u root -p < fabrica_full_dump.sql

DROP DATABASE IF EXISTS fabrica;
CREATE DATABASE fabrica CHARACTER SET utf8mb4 COLLATE utf8mb4_general_ci;
USE fabrica;

-- =========================
-- Chat table
-- =========================
CREATE TABLE IF NOT EXISTS chat_message (
  id INT AUTO_INCREMENT PRIMARY KEY,
  os_id INT NOT NULL,
  autor VARCHAR(100) NOT NULL,
  texto TEXT NULL,
  imagem VARCHAR(500) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_chat_os (os_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- =========================
-- Pedido compra and items
-- =========================
CREATE TABLE IF NOT EXISTS pedido_compra (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(100) NULL,
  os_id INT NULL,
  fornecedor VARCHAR(200) NULL,
  observacoes TEXT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_pedido_os (os_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS pedido_item (
  id INT AUTO_INCREMENT PRIMARY KEY,
  pedido_id INT NOT NULL,
  descricao VARCHAR(500) NOT NULL,
  quantidade DECIMAL(10,2) DEFAULT 1,
  preco DECIMAL(12,2) NULL,
  status ENUM('aguardando','cotado','pedido','entregue','nao tem') NOT NULL DEFAULT 'aguardando',
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_item_pedido (pedido_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- optional columns that the application expects
-- Add imagem, textual fields and date fields if missing
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS nome VARCHAR(255) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS medida_final VARCHAR(100) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS medida_sobremetal VARCHAR(100) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS material VARCHAR(200) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS observacao TEXT NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS processo_link VARCHAR(500) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS imagem VARCHAR(500) NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS ativo TINYINT(1) DEFAULT 1;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS data_prevista_compra DATE NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS data_compra_efetivada DATE NULL;
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS data_prevista_entrega DATE NULL;

-- Add foreign key to pedido_item (if pedido_compra created)
ALTER TABLE pedido_item
  ADD CONSTRAINT IF NOT EXISTS fk_item_pedido FOREIGN KEY (pedido_id) REFERENCES pedido_compra(id) ON DELETE CASCADE;

-- =========================
-- OS table alterations (data_inicio, data_fim)
-- =========================
-- If `os` table exists in your system, ensure date fields exist
ALTER TABLE os ADD COLUMN IF NOT EXISTS data_inicio DATE NULL;
ALTER TABLE os ADD COLUMN IF NOT EXISTS data_fim DATE NULL;

-- =========================
-- Peca linking to pedido_item
-- =========================
-- Add pedido_item_id to peca if applicable
ALTER TABLE peca ADD COLUMN IF NOT EXISTS pedido_item_id INT NULL;
-- Add foreign key if possible
-- Some MySQL versions do not support IF NOT EXISTS on constraints; these ALTERs may warn.
-- Attempt to add FK (will fail safely if column/table missing)
ALTER TABLE peca ADD CONSTRAINT IF NOT EXISTS fk_peca_pedido_item FOREIGN KEY (pedido_item_id) REFERENCES pedido_item(id) ON DELETE SET NULL;

-- =========================
-- Processo priority
-- =========================
ALTER TABLE processo ADD COLUMN IF NOT EXISTS prioridade ENUM('baixa','media','alta','critica') NOT NULL DEFAULT 'media';

-- =========================
-- Test / sample data
-- =========================
-- Employees
CREATE TABLE IF NOT EXISTS funcionarios (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(100) NOT NULL,
  criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO funcionarios (nome) VALUES
('João Silva'),
('Maria Oliveira'),
('Carlos Santos'),
('Ana Costa'),
('Pedro Lima');

-- Sample OS rows (if os table exists)
-- These inserts assume `os` table has columns (codigo, descricao, status, data_inicio, data_fim)
INSERT IGNORE INTO os (codigo, descricao, status, data_inicio, data_fim) VALUES
('OS-2026-001', 'Manutenção preventiva', 'ativa', '2026-01-01', NULL),
('OS-2026-002', 'Reparo hidráulico', 'ativa', '2026-01-05', NULL),
('OS-2026-003', 'Instalação elétrica', 'ativa', '2026-01-10', '2026-01-15'),
('OS-2026-004', 'Revisão mecânica', 'ativa', '2026-01-15', NULL),
('OS-2026-005', 'Calibração equipamentos', 'ativa', '2026-01-20', NULL);

-- Sample pedido_compra and pedido_item
INSERT INTO pedido_compra (codigo, os_id, fornecedor, observacoes) VALUES
('PC-001', 1, 'Fornecedor A', 'Peças para manutenção'),
('PC-002', 2, 'Fornecedor B', 'Materiais hidráulicos'),
('PC-003', 4, 'Fornecedor C', 'Componentes mecânicos');

INSERT INTO pedido_item (pedido_id, nome, descricao, medida_final, medida_sobremetal, material, observacao, processo_link, quantidade, preco, status, data_prevista_compra, data_compra_efetivada, data_prevista_entrega) VALUES
(1, 'Parafuso M10', 'Parafuso para fixação', '10mm', '12mm', 'Aço', 'Urgente', NULL, 50, 0.50, 'entregue', NULL, '2026-01-03', NULL),
(1, 'Óleo lubrificante', 'Óleo para motores', NULL, NULL, 'Óleo sintético', NULL, NULL, 10, 20.00, 'pedido', '2026-01-02', NULL, NULL),
(2, 'Mangueira hidráulica', 'Mangueira 1/2''', '500mm', '520mm', 'Borracha', 'Verificar pressão', NULL, 2, 15.00, 'cotado', NULL, NULL, NULL),
(3, 'Rolamento 6205', 'Rolamento para eixo', '25mm', '26mm', 'Aço', NULL, NULL, 4, 5.00, 'aguardando', NULL, NULL, NULL);

-- =========================
-- End of dump
-- Note: Some ALTER statements use IF NOT EXISTS which may be not supported in older MySQL versions.
-- If import fails, run statements individually or remove IF NOT EXISTS.
-- Import command:
-- mysql -u root -p < fabrica_full_dump.sql

