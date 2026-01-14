USE fabrica;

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
  INDEX idx_item_pedido (pedido_id),
  CONSTRAINT fk_item_pedido FOREIGN KEY (pedido_id) REFERENCES pedido_compra(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Adicionar colunas (ignorar erro se já existir)
ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS nome VARCHAR(255) NULL;
ALTER TABLE pedido_item ADD COLUMN medida_final VARCHAR(100) NULL;
ALTER TABLE pedido_item ADD COLUMN medida_sobremetal VARCHAR(100) NULL;
ALTER TABLE pedido_item ADD COLUMN material VARCHAR(200) NULL;
ALTER TABLE pedido_item ADD COLUMN observacao TEXT NULL;
ALTER TABLE pedido_item ADD COLUMN processo_link VARCHAR(500) NULL;
ALTER TABLE pedido_item ADD COLUMN ativo TINYINT(1) DEFAULT 1;