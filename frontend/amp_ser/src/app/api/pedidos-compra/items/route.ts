import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

export const dynamic = 'force-dynamic';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
  charset: 'utf8mb4'
};

async function ensureTables(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS pedido_compra (
      id INT AUTO_INCREMENT PRIMARY KEY
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `).catch(()=>{});
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS pedido_item (
      id INT AUTO_INCREMENT PRIMARY KEY,
      pedido_id INT NOT NULL,
      nome VARCHAR(255) NULL,
      descricao VARCHAR(500) NOT NULL,
      medida_final VARCHAR(100) NULL,
      medida_sobremetal VARCHAR(100) NULL,
      material VARCHAR(200) NULL,
      observacao TEXT NULL,
      processo_link VARCHAR(500) NULL,
      imagem VARCHAR(500) NULL,
      data_prevista_compra DATE NULL,
      data_compra_efetivada DATE NULL,
      data_prevista_entrega DATE NULL,
      quantidade DECIMAL(10,2) DEFAULT 1,
      preco DECIMAL(12,2) NULL,
      status ENUM('aguardando','cotado','pedido','entregue','nao tem') NOT NULL DEFAULT 'aguardando',
      ativo TINYINT(1) DEFAULT 1,
      criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_item_pedido (pedido_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

function formatForMySQL(val: any) {
  if (val === undefined || val === null || val === '') return null;
  if (typeof val === 'string') {
    // Normalizar para DATE 'YYYY-MM-DD'. Aceita 'YYYY-MM-DD', 'YYYY-MM-DDTHH:MM', 'YYYY-MM-DD HH:MM:SS'
    const s = val.replace('T', ' ').trim();
    // pega os 10 primeiros caracteres que correspondem a YYYY-MM-DD
    return s.slice(0, 10);
  }
  return val;
}

export async function GET(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const pedidoId = url.searchParams.get('pedidoId');
    const osId = url.searchParams.get('osId');
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    if (pedidoId) {
      const [rows] = await conn.execute('SELECT * FROM pedido_item WHERE pedido_id = ? AND ativo = 1 ORDER BY id ASC', [pedidoId]);
      return NextResponse.json(rows, { status: 200 });
    } else if (osId) {
      const [rows] = await conn.execute(`
        SELECT pi.* FROM pedido_item pi
        INNER JOIN pedido_compra pc ON pi.pedido_id = pc.id
        WHERE pc.os_id = ? AND pi.ativo = 1 ORDER BY pi.id ASC
      `, [osId]);
      return NextResponse.json(rows, { status: 200 });
    } else {
      return NextResponse.json({ message: 'pedidoId ou osId é obrigatório' }, { status: 400 });
    }
  } catch (e: any) {
    console.error('Erro listar itens:', e);
    return NextResponse.json({ message: e.message || 'Erro ao listar itens' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const { pedidoId, osId, nome, descricao, medida_final, medida_sobremetal, material, observacao, processo_link, imagem, quantidade, preco, status,
      data_prevista_compra, data_compra_efetivada, data_prevista_entrega } = body;
    if (!descricao) return NextResponse.json({ message: 'Dados inválidos' }, { status: 400 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);

    let finalPedidoId = pedidoId;
    if (!finalPedidoId && osId) {
      // Criar pedido se não existir
      const [existing] = await conn.execute('SELECT id FROM pedido_compra WHERE os_id = ? LIMIT 1', [osId]);
      if ((existing as any[]).length === 0) {
        const [res] = await conn.execute('INSERT INTO pedido_compra (os_id) VALUES (?)', [osId]);
        finalPedidoId = (res as any)?.insertId;
      } else {
        finalPedidoId = (existing as any[])[0].id;
      }
    }
    if (!finalPedidoId) return NextResponse.json({ message: 'pedidoId ou osId obrigatório' }, { status: 400 });

    const [res] = await conn.execute(
      'INSERT INTO pedido_item (pedido_id, nome, descricao, medida_final, medida_sobremetal, material, observacao, processo_link, imagem, data_prevista_compra, data_compra_efetivada, data_prevista_entrega, quantidade, preco, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [finalPedidoId, nome || null, descricao, medida_final || null, medida_sobremetal || null, material || null, observacao || null, processo_link || null, imagem || null,
        formatForMySQL(data_prevista_compra), formatForMySQL(data_compra_efetivada), formatForMySQL(data_prevista_entrega), quantidade || 1, preco || null, status || 'aguardando']
    );
    const insertId = (res as any)?.insertId;
    return NextResponse.json({ id: insertId }, { status: 201 });
  } catch (e: any) {
    console.error('Erro criar item:', e);
    return NextResponse.json({ message: e.message || 'Erro ao criar item' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function PUT(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    const body = await req.json();
    console.log('PUT /api/pedidos-compra/items called with id=', id, 'body=', JSON.stringify(body));
    const { nome, descricao, medida_final, medida_sobremetal, material, observacao, processo_link, imagem, quantidade, preco, status,
      data_prevista_compra, data_compra_efetivada, data_prevista_entrega } = body;
    if (!id) return NextResponse.json({ message: 'id é obrigatório' }, { status: 400 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    try {
      // Garantir que a coluna `imagem` exista (algumas bases antigas podem não ter)
      try {
        await conn.execute("ALTER TABLE pedido_item ADD COLUMN IF NOT EXISTS imagem VARCHAR(500) NULL");
        console.log('Garantida coluna imagem em pedido_item (se não existia).');
      } catch (alterErr:any) {
        console.warn('Falha ao assegurar coluna imagem (provavelmente versão MySQL sem IF NOT EXISTS):', alterErr?.message || alterErr);
        try {
          // fallback: tentar adicionar sem IF NOT EXISTS (pode falhar se já existir)
          await conn.execute("ALTER TABLE pedido_item ADD COLUMN imagem VARCHAR(500) NULL");
          console.log('Coluna imagem adicionada com fallback.');
        } catch (fallbackErr:any) {
          console.warn('Fallback ALTER TABLE imagem falhou (pode ser seguro):', fallbackErr?.message || fallbackErr);
        }
      }

      const params = [nome || null, descricao || null, medida_final || null, medida_sobremetal || null, material || null, observacao || null, processo_link || null, imagem || null,
        formatForMySQL(data_prevista_compra), formatForMySQL(data_compra_efetivada), formatForMySQL(data_prevista_entrega), quantidade || 1, preco || null, status || 'aguardando', id];
      console.log('Executando UPDATE pedido_item com params:', params);
      await conn.execute(
        'UPDATE pedido_item SET nome = ?, descricao = ?, medida_final = ?, medida_sobremetal = ?, material = ?, observacao = ?, processo_link = ?, imagem = ?, data_prevista_compra = ?, data_compra_efetivada = ?, data_prevista_entrega = ?, quantidade = ?, preco = ?, status = ? WHERE id = ? LIMIT 1',
        params
      );
    } catch (sqlErr:any) {
      console.error('SQL Error ao atualizar pedido_item:', sqlErr?.message || sqlErr, { code: sqlErr?.code, errno: sqlErr?.errno, sqlMessage: sqlErr?.sqlMessage });
      return NextResponse.json({ message: 'Erro SQL ao atualizar item' }, { status: 500 });
    }
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro atualizar item:', e);
    return NextResponse.json({ message: e.message || 'Erro ao atualizar item' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function DELETE(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return NextResponse.json({ message: 'id é obrigatório' }, { status: 400 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute('UPDATE pedido_item SET ativo = 0 WHERE id = ? LIMIT 1', [id]);
    return NextResponse.json({ message: 'Removido' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro deletar item:', e);
    return NextResponse.json({ message: e.message || 'Erro ao deletar item' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
