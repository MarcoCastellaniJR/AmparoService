const mysql = require('mysql2/promise');

async function resetDatabase() {
  const conn = await mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'castellani',
    database: 'fabrica',
    multipleStatements: true,
    charset: 'utf8mb4'
  });

  console.log('Limpando dados...');

  // Limpar dados em ordem de dependências
  await conn.query('DELETE FROM processo');
  await conn.query('DELETE FROM fluxo_processo');
  await conn.query('DELETE FROM peca_combinacao');
  await conn.query('DELETE FROM peca');
  await conn.query('DELETE FROM pedido_item');
  await conn.query('DELETE FROM pedido_compra');
  await conn.query('DELETE FROM os_relatorio');
  await conn.query('DELETE FROM os_financeiro');
  await conn.query('DELETE FROM os');
  await conn.query('DELETE FROM chat_message');
  await conn.query('DELETE FROM relatorio_entrada');
  await conn.query('DELETE FROM meta_mensal');
  await conn.query('DELETE FROM empresas');
  await conn.query('DELETE FROM maquina');

  // Resetar funcionários
  await conn.query('DELETE FROM funcionarios');
  await conn.query('ALTER TABLE funcionarios AUTO_INCREMENT = 1');

  // Inserir funcionários corretos
  const funcionarios = [
    'Danilo',
    'Vinicius',
    'Andre',
    'Leandro',
    'Rodrigo',
    'Marcos',
    'Luan',
    'Mateus',
    'Murilo'
  ];

  for (const nome of funcionarios) {
    await conn.query('INSERT INTO funcionarios (nome) VALUES (?)', [nome]);
  }

  console.log('Funcionários inseridos:', funcionarios);

  // Resetar outras tabelas
  await conn.query('ALTER TABLE os AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE peca AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE pedido_compra AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE pedido_item AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE processo AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE chat_message AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE empresas AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE maquina AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE meta_mensal AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE relatorio_entrada AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE os_financeiro AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE os_relatorio AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE fluxo_processo AUTO_INCREMENT = 1');
  await conn.query('ALTER TABLE peca_combinacao AUTO_INCREMENT = 1');

  console.log('Banco de dados limpo e funcionários restaurados!');
  await conn.end();
}

resetDatabase().catch(console.error);