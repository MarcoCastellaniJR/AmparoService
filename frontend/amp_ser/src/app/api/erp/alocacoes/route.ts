// app/api/erp/alocacoes/route.ts
import { NextResponse, NextRequest } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = { host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// GET: Busca todas as alocações (processos com datas e funcionários) para o período
export async function GET(request: NextRequest) {
    let connection: mysql.Connection | null = null;
    try {
        const { searchParams } = new URL(request.url);
        const dataInicio = searchParams.get('dataInicio');
        const dataFim = searchParams.get('dataFim');

        connection = await mysql.createConnection(dbConfig);
        
        // Query que traz: OS ativas -> Peças -> Processos com datas e funcionários
        const QUERY = `
            SELECT 
                os.id as os_id,
                os.codigo as os_codigo,
                os.descricao as os_descricao,
                peca.id as peca_id,
                peca.nome as peca_nome,
                processo.id as processo_id,
                processo.nome_processo,
                processo.data_inicio_real,
                processo.data_fim_real,
                processo.duracao_horas,
                processo.status as processo_status,
                funcionario.id as funcionario_id,
                funcionario.nome as funcionario_nome
            FROM os
            INNER JOIN peca ON peca.os_id = os.id
            INNER JOIN processo ON processo.peca_id = peca.id
            LEFT JOIN funcionarios funcionario ON funcionario.id = processo.funcionario_id
            WHERE os.status = 'ativa'
                AND peca.status = 'ativa'
                AND processo.data_inicio_real IS NOT NULL
                ${dataInicio && dataFim ? `AND (
                    (processo.data_inicio_real BETWEEN ? AND ?) OR
                    (processo.data_fim_real BETWEEN ? AND ?) OR
                    (processo.data_inicio_real <= ? AND processo.data_fim_real >= ?)
                )` : ''}
            ORDER BY os.id, peca.id, processo.id
        `;

        const params = dataInicio && dataFim 
            ? [dataInicio, dataFim, dataInicio, dataFim, dataInicio, dataFim]
            : [];

        const [rows] = await connection.query(QUERY, params);
        return NextResponse.json(rows);

    } catch (error) {
        console.error("Erro no GET /api/erp/alocacoes:", error);
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão:', e);
        }
    }
}
