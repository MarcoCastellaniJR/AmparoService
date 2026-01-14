USE fabrica;

ALTER TABLE pedido_item ADD COLUMN ativo TINYINT(1) DEFAULT 1;