-- Script para verificar e criar estrutura completa do banco de dados

-- 1. Criar tabela empresas
CREATE TABLE IF NOT EXISTS empresas (
  id INT AUTO_INCREMENT PRIMARY KEY,
  nome VARCHAR(200) NOT NULL,
  telefone VARCHAR(20) NULL,
  email VARCHAR(100) NULL,
  endereco TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uk_empresa_nome (nome)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Verificar se tabela OS existe, caso contrário criar
CREATE TABLE IF NOT EXISTS os (
  id INT AUTO_INCREMENT PRIMARY KEY,
  codigo VARCHAR(50) NOT NULL,
  descricao TEXT,
  data_criacao TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  status ENUM('ativa','inativa') DEFAULT 'ativa',
  UNIQUE KEY uk_os_codigo (codigo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Criar tabela relatorio_entrada
CREATE TABLE IF NOT EXISTS relatorio_entrada (
  id INT AUTO_INCREMENT PRIMARY KEY,
  os_id INT NOT NULL,
  data_entrada DATE NOT NULL,
  empresa_id INT NULL,
  empresa_nome VARCHAR(200) NOT NULL,
  cliente_telefone VARCHAR(20) NULL,
  equipamento VARCHAR(150) NULL,
  fabricante VARCHAR(100) NULL,
  modelo VARCHAR(100) NULL,
  numero_serie VARCHAR(100) NULL,
  observacoes TEXT NULL,
  imagens TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_entrada_os (os_id),
  INDEX idx_entrada_empresa (empresa_id),
  FOREIGN KEY (os_id) REFERENCES os(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Verificar estrutura
SHOW TABLES;
DESCRIBE empresas;
DESCRIBE os;
DESCRIBE relatorio_entrada;
