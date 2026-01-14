-- Adicionar campo prioridade na tabela processo
ALTER TABLE processo 
ADD COLUMN prioridade ENUM('baixa', 'media', 'alta', 'critica') NOT NULL DEFAULT 'media' AFTER ordem;
