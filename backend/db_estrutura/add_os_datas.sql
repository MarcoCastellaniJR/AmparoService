-- Adicionar campos data_inicio e data_fim na tabela os
ALTER TABLE os 
ADD COLUMN data_inicio DATE NULL AFTER descricao,
ADD COLUMN data_fim DATE NULL AFTER data_inicio;
