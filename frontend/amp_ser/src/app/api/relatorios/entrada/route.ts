import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

export const dynamic = 'force-dynamic';

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
  charset: 'utf8mb4',
};

async function ensureTables(conn: mysql.Connection) {
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS relatorio_entrada (
      id INT AUTO_INCREMENT PRIMARY KEY,
      os_id INT NOT NULL,
      data_entrada DATE NOT NULL,
      empresa_id INT NULL,
      empresa_nome VARCHAR(200) NOT NULL,
      cliente_telefone VARCHAR(20) NULL,
      equipamento VARCHAR(150) NULL,
      fabricante VARCHAR(100) NULL,
      modelo VARCHAR(100) NULL,
      numero_serie VARCHAR(100) NULL,
      observacoes TEXT NULL,
      imagens TEXT NULL,
      ativo TINYINT(1) DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      INDEX idx_entrada_os (os_id),
      INDEX idx_entrada_empresa (empresa_id)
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
      const [rows] = await conn.execute('SELECT * FROM relatorio_entrada WHERE os_id = ? AND ativo = 1 ORDER BY id DESC LIMIT 1', [osId]);
      return NextResponse.json(rows, { status: 200 });
    }
    const [rows] = await conn.execute('SELECT * FROM relatorio_entrada WHERE ativo = 1 ORDER BY id DESC LIMIT 50');
    return NextResponse.json(rows, { status: 200 });
  } catch (e: any) {
    console.error('Erro listar relatório entrada:', e);
    return NextResponse.json({ message: e.message || 'Erro ao listar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function POST(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    const {
      osId,
      dataEntrada,
      empresaId,
      empresaNome,
      clienteTelefone,
      equipamento,
      fabricante,
      modelo,
      numeroSerie,
      observacoes,
      imagens
    } = body;
    if (!osId || !dataEntrada || !empresaNome) {
      return NextResponse.json({ message: 'Dados inválidos' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute(
      `INSERT INTO relatorio_entrada (os_id, data_entrada, empresa_id, empresa_nome, cliente_telefone, equipamento, fabricante, modelo, numero_serie, observacoes, imagens)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      [osId, dataEntrada, empresaId || null, empresaNome, clienteTelefone || null, equipamento || null, fabricante || null, modelo || null, numeroSerie || null, observacoes || null, imagens || null]
    );
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro salvar relatório entrada:', e);
    return NextResponse.json({ message: e.message || 'Erro ao salvar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function PUT(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return NextResponse.json({ message: 'ID necessário' }, { status: 400 });
    const body = await req.json();
    const {
      osId,
      dataEntrada,
      empresaId,
      empresaNome,
      clienteTelefone,
      equipamento,
      fabricante,
      modelo,
      numeroSerie,
      observacoes,
      imagens
    } = body;
    if (!osId || !dataEntrada || !empresaNome) {
      return NextResponse.json({ message: 'Dados inválidos' }, { status: 400 });
    }
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute(
      `UPDATE relatorio_entrada SET os_id=?, data_entrada=?, empresa_id=?, empresa_nome=?, cliente_telefone=?, equipamento=?, fabricante=?, modelo=?, numero_serie=?, observacoes=?, imagens=? WHERE id=?`,
      [osId, dataEntrada, empresaId || null, empresaNome, clienteTelefone || null, equipamento || null, fabricante || null, modelo || null, numeroSerie || null, observacoes || null, imagens || null, id]
    );
    return NextResponse.json({ message: 'OK' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro atualizar relatório entrada:', e);
    return NextResponse.json({ message: e.message || 'Erro ao atualizar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

export async function DELETE(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const id = url.searchParams.get('id');
    if (!id) return NextResponse.json({ message: 'ID necessário' }, { status: 400 });
    conn = await mysql.createConnection(dbConfig);
    await ensureTables(conn);
    await conn.execute('UPDATE relatorio_entrada SET ativo = 0 WHERE id = ? LIMIT 1', [id]);
    return NextResponse.json({ message: 'Removido' }, { status: 200 });
  } catch (e: any) {
    console.error('Erro deletar relatório entrada:', e);
    return NextResponse.json({ message: e.message || 'Erro ao deletar' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
