import { NextResponse } from 'next/server';
import mysql from 'mysql2/promise';

// Conexão MySQL (consistente com backend/scripts)
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: 'castellani',
  database: 'fabrica',
};

const toCompetencia = (mes: string | null) => {
  if (!mes) return null; // mes no formato YYYY-MM
  const [y, m] = mes.split('-');
  if (!y || !m) return null;
  return `${y}-${m}-01`;
};

async function ensureTables(conn: mysql.Connection) {
  // Cria meta_mensal e os_financeiro se ainda não existirem
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS meta_mensal (
      id INT AUTO_INCREMENT PRIMARY KEY,
      competencia DATE NOT NULL,
      meta_faturamento DECIMAL(15,2) NOT NULL DEFAULT 0,
      UNIQUE KEY uq_meta_mensal_competencia (competencia)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
  await conn.execute(`
    CREATE TABLE IF NOT EXISTS os_financeiro (
      id INT AUTO_INCREMENT PRIMARY KEY,
      os_id INT NOT NULL,
      competencia DATE NOT NULL,
      previsto DECIMAL(15,2) NOT NULL DEFAULT 0,
      gasto DECIMAL(15,2) NOT NULL DEFAULT 0,
      lucro DECIMAL(15,2) AS ((previsto - gasto)) STORED,
      percent_meta DECIMAL(7,4) NULL,
      observacoes TEXT NULL,
      mes_entrada_meta VARCHAR(7) NULL COMMENT 'YYYY-MM formato',
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_os_financeiro (os_id, competencia)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
  `);
}

// GET: retorna meta do mês e financeiro por OS no mês
export async function GET(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const url = new URL(req.url);
    const mes = url.searchParams.get('mes'); // YYYY-MM
    const competencia = toCompetencia(mes);
    conn = await mysql.createConnection(dbConfig);

    const result: any = { metaMensal: {}, osFinanceiro: {} };

    if (competencia) {
      await ensureTables(conn);
      // Meta mensal
      const [rowsMeta] = await conn.execute(
        'SELECT meta_faturamento FROM meta_mensal WHERE competencia = ?',
        [competencia]
      );
      const metaArray = rowsMeta as Array<{ meta_faturamento: number }>;
      result.metaMensal[mes as string] = metaArray[0]
        ? { metaFaturamento: Number(metaArray[0].meta_faturamento) }
        : null;

      // Financeiro por OS na competência
      const [rowsFin] = await conn.execute(
        'SELECT os_id, previsto, gasto, lucro, percent_meta, observacoes, mes_entrada_meta FROM os_financeiro WHERE competencia = ?',
        [competencia]
      );
      const finArray = rowsFin as Array<any>;
      finArray.forEach((r) => {
        result.osFinanceiro[r.os_id] = {
          previsto: Number(r.previsto || 0),
          gasto: Number(r.gasto || 0),
          observacoes: r.observacoes || '',
          lucro: Number(r.lucro || (Number(r.previsto || 0) - Number(r.gasto || 0))),
          percentMeta: r.percent_meta !== null && r.percent_meta !== undefined ? Number(r.percent_meta) : 0,
          mesEntradaMeta: r.mes_entrada_meta || null,
        };
      });
    } else {
      // Sem filtro de mês: retornar vazio (ou poderíamos retornar tudo, mas front usa sempre mês)
      result.metaMensal = {};
      result.osFinanceiro = {};
    }

    return NextResponse.json(result, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ message: e?.message || 'Erro ao ler Admin Fields (DB)' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}

// PUT: upsert meta mensal e financeiro de OS
// Body esperado:
// {
//   metaMensal: { mes: '2025-11', metaFaturamento: 150000 },
//   osFinanceiro: { osId: 123, previsto: 25000, gasto: 12000, observacoes: '...', lucro: 13000, percentMeta: 80 }
// }
export async function PUT(req: Request) {
  let conn: mysql.Connection | null = null;
  try {
    const body = await req.json();
    conn = await mysql.createConnection(dbConfig);

    // Determinar competência (mês) a partir de qualquer fonte válida do body
    const mesPayload: string | null = body?.mes || body?.metaMensal?.mes || body?.osFinanceiro?.mes || null;
    const competenciaFromAny = toCompetencia(mesPayload);

    // Garantir tabelas
    await ensureTables(conn);

    // Meta mensal (apenas se veio bloco metaMensal)
    if (body?.metaMensal?.mes) {
      const competencia = toCompetencia(body.metaMensal.mes);
      const meta = Number(body.metaMensal.metaFaturamento || 0);
      if (competencia) {
        await conn.execute(
          `INSERT INTO meta_mensal (competencia, meta_faturamento)
           VALUES (?, ?)
           ON DUPLICATE KEY UPDATE meta_faturamento = VALUES(meta_faturamento)`,
          [competencia, meta]
        );
      }
    }

    // Financeiro por OS (aceita mes em body.mes ou em osFinanceiro.mes ou em metaMensal.mes)
    if (body?.osFinanceiro?.osId && competenciaFromAny) {
      const competencia = competenciaFromAny;
      const osId = Number(body.osFinanceiro.osId);
      const previsto = Number(body.osFinanceiro.previsto || 0);
      const gasto = Number(body.osFinanceiro.gasto || 0);
      const observacoes = body.osFinanceiro.observacoes || '';
      const percentMeta = body.osFinanceiro.percentMeta !== undefined && body.osFinanceiro.percentMeta !== null
        ? Number(body.osFinanceiro.percentMeta)
        : null; // pode ser null
      const mesEntradaMeta = body.osFinanceiro.mesEntradaMeta || null; // formato YYYY-MM
      if (competencia) {
        await conn.execute(
          `INSERT INTO os_financeiro (os_id, competencia, previsto, gasto, percent_meta, observacoes, mes_entrada_meta)
           VALUES (?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE previsto = VALUES(previsto), gasto = VALUES(gasto), percent_meta = VALUES(percent_meta), observacoes = VALUES(observacoes), mes_entrada_meta = VALUES(mes_entrada_meta)`,
          [osId, competencia, previsto, gasto, percentMeta, observacoes, mesEntradaMeta]
        );
      }
    }

    return NextResponse.json({ message: 'Salvo com sucesso' }, { status: 200 });
  } catch (e: any) {
    return NextResponse.json({ message: e?.message || 'Erro ao salvar Admin Fields (DB)' }, { status: 500 });
  } finally {
    if (conn) await conn.end();
  }
}
