-- Script para inserir dados de teste: funcionários, OSs, processos, pedidos de compra
-- Simulando um mês de trabalho (janeiro 2026)

USE fabrica;

-- Inserir funcionários (se tabela não existir, criar)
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

-- Inserir OSs para janeiro 2026
INSERT INTO os (codigo, descricao, status, data_inicio, data_fim) VALUES
('OS-2026-001', 'Manutenção preventiva', 'ativa', '2026-01-01', NULL),
('OS-2026-002', 'Reparo hidráulico', 'ativa', '2026-01-05', NULL),
('OS-2026-003', 'Instalação elétrica', 'ativa', '2026-01-10', '2026-01-15'),
('OS-2026-004', 'Revisão mecânica', 'ativa', '2026-01-15', NULL),
('OS-2026-005', 'Calibração equipamentos', 'ativa', '2026-01-20', NULL);

-- Inserir processos (comentado por enquanto para evitar erros)
-- INSERT INTO processos (os_id, funcionario_id, descricao, status, data_inicio, data_fim, prioridade) VALUES
-- (1, 1, 'Inspeção inicial', 'concluido', '2026-01-01', '2026-01-02', 'alta'),
-- (1, 2, 'Diagnóstico', 'pendente', '2026-01-03', NULL, 'media'),
-- (2, 3, 'Substituição de peças', 'pendente', '2026-01-05', NULL, 'alta'),
-- (3, 4, 'Instalação de cabos', 'concluido', '2026-01-10', '2026-01-12', 'media'),
-- (3, 5, 'Testes elétricos', 'concluido', '2026-01-13', '2026-01-15', 'baixa'),
-- (4, 1, 'Desmontagem', 'pendente', '2026-01-15', NULL, 'alta'),
-- (5, 2, 'Calibração sensores', 'pendente', '2026-01-20', NULL, 'media');

-- Inserir pedidos de compra
INSERT INTO pedido_compra (codigo, os_id, fornecedor, observacoes) VALUES
('PC-001', 1, 'Fornecedor A', 'Peças para manutenção'),
('PC-002', 2, 'Fornecedor B', 'Materiais hidráulicos'),
('PC-003', 4, 'Fornecedor C', 'Componentes mecânicos');

-- Inserir itens de pedidos
INSERT INTO pedido_item (pedido_id, nome, descricao, medida_final, medida_sobremetal, material, observacao, processo_link, quantidade, preco, status) VALUES
(1, 'Parafuso M10', 'Parafuso para fixação', '10mm', '12mm', 'Aço', 'Urgente', NULL, 50, 0.50, 'entregue'),
(1, 'Óleo lubrificante', 'Óleo para motores', NULL, NULL, 'Óleo sintético', NULL, NULL, 10, 20.00, 'pedido'),
(2, 'Mangueira hidráulica', 'Mangueira 1/2"', '500mm', '520mm', 'Borracha', 'Verificar pressão', NULL, 2, 15.00, 'cotado'),
(3, 'Rolamento 6205', 'Rolamento para eixo', '25mm', '26mm', 'Aço', NULL, NULL, 4, 5.00, 'aguardando');

-- Simular andamento: atualizar status ao longo do mês
-- Exemplo: alguns itens mudam de status em datas simuladas
-- (Como é SQL estático, apenas inserir com status finais simulados)

-- Para simulação dinâmica, seria necessário um script, mas aqui inserimos dados estáticos representando o mês.