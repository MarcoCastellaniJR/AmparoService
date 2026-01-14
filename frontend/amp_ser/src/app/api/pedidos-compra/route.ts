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
      id INT AUTO_INCREMENT PRIMARY KEY,
      codigo VARCHAR(100) NULL,
      os_id INT NULL,
      fornecedor VARCHAR(200) NULL,
      observacoes TEXT NULL,
      criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_pedido_os (os_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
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
      quantidade DECIMAL(10,2) DEFAULT 1,
      preco DECIMAL(12,2) NULL,
      status ENUM('aguardando','cotado','pedido','entregue','nao tem') NOT NULL DEFAULT 'aguardando',
      criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_item_pedido (pedido_id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

export async function GET(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const osId = url.searchParams.get('osId');
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    if (osId) {
      let [rows] = await conn.execute('SELECT * FROM pedido_compra WHERE os_id = ? ORDER BY id DESC', [osId]);
      if ((rows as any[]).length === 0) {
        // Criar pedido automaticamente
        const [res] = await conn.execute('INSERT INTO pedido_compra (os_id) VALUES (?)', [osId]);
        const newId = (res as any)?.insertId;
        [rows] = await conn.execute('SELECT * FROM pedido_compra WHERE id = ?', [newId]);
      }
      return NextResponse.json(rows, { status: 200 });
    }
    const [rows] = await conn.execute('SELECT * FROM pedido_compra ORDER BY id DESC LIMIT 100');
    return NextResponse.json(rows, { status: 200 });
  } catch (e: any) {
    console.error('Erro listar pedidos:', e);
    return NextResponse.json({ message: e.message || 'Erro ao listar pedidos' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const { osId, codigo, fornecedor, observacoes } = body;
    if (!fornecedor) {
      return NextResponse.json({ message: 'Fornecedor é obrigatório' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    const [res] = await conn.execute(
      'INSERT INTO pedido_compra (codigo, os_id, fornecedor, observacoes) VALUES (?,?,?,?)',
      [codigo || null, osId || null, fornecedor, observacoes || null]
    );
    const insertId = (res as any)?.insertId;
    return NextResponse.json({ id: insertId }, { status: 201 });
  } catch (e: any) {
    console.error('Erro criar pedido:', e);
    return NextResponse.json({ message: e.message || 'Erro ao criar pedido' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function PUT(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const { id, codigo, osId, fornecedor, observacoes } = body;
    if (!id) return NextResponse.json({ message: 'id é obrigatório' }, { status: 400 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute(
      'UPDATE pedido_compra SET codigo = ?, os_id = ?, fornecedor = ?, observacoes = ? WHERE id = ? LIMIT 1',
      [codigo || null, osId || null, fornecedor || null, observacoes || null, id]
    );
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro atualizar pedido:', e);
    return NextResponse.json({ message: e.message || 'Erro ao atualizar pedido' }, { status: 500 });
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
    await conn.execute('DELETE FROM pedido_compra WHERE id = ? LIMIT 1', [id]);
    return NextResponse.json({ message: 'Removido' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro deletar pedido:', e);
    return NextResponse.json({ message: e.message || 'Erro ao deletar pedido' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
