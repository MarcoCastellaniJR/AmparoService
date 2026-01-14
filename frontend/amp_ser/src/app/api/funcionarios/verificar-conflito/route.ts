import { NextRequest, NextResponse } from "next/server";
import mysql from "mysql2/promise";

// Configuração do banco de dados
const dbConfig = {
  host: "localhost",
  user: "root",
  password: "castellani",
  database: "fabrica",
};

/**
 * POST /api/funcionarios/verificar-conflito
 * Verifica se há conflito de alocação de funcionário
 * Body: { funcionarioId, dataInicio, dataFim, processoIdAtual? }
 */
export async function POST(request: NextRequest) {
  let connection;

  try {
    const body = await request.json();
    const { funcionarioId, dataInicio, dataFim, processoIdAtual } = body;

    console.log("Verificando conflito para:", { funcionarioId, dataInicio, dataFim, processoIdAtual });

    // Validações básicas
    if (!funcionarioId || !dataInicio || !dataFim) {
      return NextResponse.json(
        { message: "funcionarioId, dataInicio e dataFim são obrigatórios." },
        { status: 400 }
      );
    }

    // Conecta ao banco
    connection = await mysql.createConnection(dbConfig);

    // Query para buscar processos que se sobrepõem no tempo
    // LÓGICA COMPLETA DE SOBREPOSIÇÃO:
    // Dois intervalos [A_inicio, A_fim] e [B_inicio, B_fim] se sobrepõem SE E SOMENTE SE:
    // NOT (A_fim <= B_inicio OR B_fim <= A_inicio)
    // Ou de forma positiva: (A_inicio < B_fim) AND (B_inicio < A_fim)
    // 
    // Para o funcionário estar disponível, NÃO pode haver nenhum processo existente onde:
    // - processo_existente.inicio < novo.fim  (processo existente começa antes do novo terminar)
    // - novo.inicio < processo_existente.fim  (o novo começa antes do existente terminar)
    let query = `
      SELECT 
        p.id,
        p.nome_processo,
        p.data_inicio_real,
        p.data_fim_real,
        pc.nome as peca_nome,
        os.codigo as codigo_os,
        f.nome as funcionario_nome
      FROM processo p
      INNER JOIN peca pc ON p.peca_id = pc.id
      INNER JOIN os os ON pc.os_id = os.id
      INNER JOIN funcionarios f ON p.funcionario_id = f.id
      WHERE p.funcionario_id = ?
        AND p.data_inicio_real IS NOT NULL
        AND p.data_fim_real IS NOT NULL
        AND NOT (
          p.data_fim_real <= ? OR ? <= p.data_inicio_real
        )
    `;

    const params: any[] = [funcionarioId, dataInicio, dataFim];

    // Se estiver editando um processo existente, exclui ele da verificação
    if (processoIdAtual) {
      query += ` AND p.id != ?`;
      params.push(processoIdAtual);
    }

    console.log("Query SQL:", query);
    console.log("Parâmetros:", params);
    
    const [rows] = await connection.execute(query, params);
    const conflitos = rows as any[];

    console.log(`\n🔍 Conflitos encontrados: ${conflitos.length}`);
    if (conflitos.length > 0) {
      console.log("\n📋 Detalhes completos dos conflitos:");
      conflitos.forEach((c, idx) => {
        console.log(`\n  ${idx + 1}. Processo ID: ${c.id}`);
        console.log(`     OS: ${c.codigo_os}`);
        console.log(`     Peça: ${c.peca_nome}`);
        console.log(`     Processo: ${c.nome_processo}`);
        console.log(`     Início: ${c.data_inicio_real}`);
        console.log(`     Fim: ${c.data_fim_real}`);
      });
    } else {
      console.log("✅ Nenhum conflito encontrado - funcionário disponível");
    }

    if (conflitos.length > 0) {
      // Formata os conflitos para retornar informação útil
      const detalhesConflitos = conflitos.map((c) => ({
        processoId: c.id,
        nomeProcesso: c.nome_processo,
        pecaNome: c.peca_nome,
        codigoOs: c.codigo_os,
        funcionarioNome: c.funcionario_nome,
        dataInicio: c.data_inicio_real,
        dataFim: c.data_fim_real,
      }));

      return NextResponse.json(
        {
          conflito: true,
          message: "Funcionário já está alocado neste período.",
          detalhes: detalhesConflitos,
        },
        { status: 200 }
      );
    }

    // Sem conflitos
    return NextResponse.json(
      {
        conflito: false,
        message: "Funcionário disponível neste período.",
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error("Erro ao verificar conflito de funcionário:", error);
    return NextResponse.json(
      { message: "Erro interno do servidor", error: error.message },
      { status: 500 }
    );
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}
