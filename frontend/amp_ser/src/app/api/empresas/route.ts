import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

export const dynamic = 'force-dynamic';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

async function ensureTables(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS empresas (
      id INT AUTO_INCREMENT PRIMARY KEY,
      nome VARCHAR(200) NOT NULL,
      telefone VARCHAR(20) NULL,
      email VARCHAR(100) NULL,
      endereco TEXT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE KEY uk_empresa_nome (nome)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

export async function GET(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    const [rows] = await conn.execute('SELECT id, nome, telefone, email FROM empresas ORDER BY nome ASC');
    return NextResponse.json(rows, { status: 200 });
  } catch (e: any) {
    console.error('Erro listar empresas:', e);
    return NextResponse.json({ message: e.message || 'Erro ao listar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const { nome, telefone, email, endereco } = body;
    if (!nome) {
      return NextResponse.json({ message: 'Nome obrigatório' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    const [result] = await conn.execute(
      'INSERT INTO empresas (nome, telefone, email, endereco) VALUES (?,?,?,?)',
      [nome, telefone || null, email || null, endereco || null]
    );
    const insertId = (result as any).insertId;
    return NextResponse.json({ id: insertId, message: 'OK' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro criar empresa:', e);
    return NextResponse.json({ message: e.message || 'Erro ao criar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
