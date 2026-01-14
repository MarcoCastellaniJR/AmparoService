USE fabrica;

ALTER TABLE peca ADD COLUMN pedido_item_id INT NULL;
ALTER TABLE peca ADD CONSTRAINT fk_peca_pedido_item FOREIGN KEY (pedido_item_id) REFERENCES pedido_item(id) ON DELETE SET NULL;