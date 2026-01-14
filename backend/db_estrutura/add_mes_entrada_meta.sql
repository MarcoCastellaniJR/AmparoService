-- Script para adicionar coluna mes_entrada_meta na tabela os_financeiro
-- Esta coluna armazena o mês (formato YYYY-MM) em que a OS vai entrar efetivamente na meta

USE fabrica;

-- Adiciona coluna se não existir
ALTER TABLE os_financeiro 
ADD COLUMN mes_entrada_meta VARCHAR(7) NULL;

-- Verificar estrutura atualizada
DESCRIBE os_financeiro;
