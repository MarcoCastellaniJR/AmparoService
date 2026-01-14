// app/api/processos/[id]/route.ts

import { NextResponse, NextRequest } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = {  host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// PUT: Atualiza as datas reais de um processo específico
export async function PUT(
    request: NextRequest, 
    { params }: { params: Promise<{ id: string }> }
) {
    // Await params - Next.js 15 mudou params para Promise
    const resolvedParams = await params;
    const processoId = resolvedParams.id;
    
    console.log("Parâmetros recebidos na rota - processoId:", processoId); 

    // console.log("Recebido processoId:", processoId); // Adicione um log para depurar

    if (!processoId) {
        // Se ainda assim o ID não vier, retornamos 400
        return NextResponse.json({ message: 'ID do processo é obrigatório.' }, { status: 400 });
    }

    let connection: mysql.Connection | null = null;
    try {
        const body = await request.json();
        const { data_inicio_real, data_fim_real, funcionario_id, status, duracao_horas, prioridade } = body;

        console.log("Recebido body:", body); // log para depurar

        // Helper: converte 'YYYY-MM-DDTHH:MM' (datetime-local) para 'YYYY-MM-DD HH:MM:SS'
        const formatForMySQL = (val: any) => {
            if (!val) return null;
            // Se for string no formato 'YYYY-MM-DDTHH:MM' ou 'YYYY-MM-DDTHH:MM:SS'
            if (typeof val === 'string') {
                const replaced = val.replace('T', ' ');
                // adiciona segundos se estiver ausente
                if (replaced.length === 16) return `${replaced}:00`;
                return replaced;
            }
            return val;
        };

        const inicio = data_inicio_real === undefined ? undefined : formatForMySQL(data_inicio_real);
        const fim = data_fim_real === undefined ? undefined : formatForMySQL(data_fim_real);

        // Normaliza IDs e valores: '' -> null, strings numéricas -> number
        const processoIdNum = Number(processoId);
        const funcionarioIdNum = (funcionario_id === '' || funcionario_id === null)
            ? null
            : (funcionario_id === undefined ? undefined : Number(funcionario_id));

        if (Number.isNaN(processoIdNum)) {
            return NextResponse.json({ message: 'ID do processo inválido.' }, { status: 400 });
        }

        if (funcionarioIdNum !== null && Number.isNaN(funcionarioIdNum)) {
            return NextResponse.json({ message: 'ID do funcionário inválido.' }, { status: 400 });
        }

        connection = await mysql.createConnection(dbConfig);
        // Build dynamic update set based on provided fields
        const setClauses: string[] = [];
        const params: any[] = [];

        if (inicio !== undefined) { setClauses.push('data_inicio_real = ?'); params.push(inicio ?? null); }
        if (fim !== undefined) { setClauses.push('data_fim_real = ?'); params.push(fim ?? null); }
        if (funcionarioIdNum !== undefined) { setClauses.push('funcionario_id = ?'); params.push(funcionarioIdNum ?? null); }
        if (status !== undefined) {
            // Mapeia status do frontend para enum do banco
            // Frontend: 'produzindo' | 'atrasado' | 'finalizado' | 'planejado'
            // Banco: 'planejado' | 'em_progresso' | 'concluido'
            let dbStatus: string | null = null;
            if (status === 'produzindo') dbStatus = 'em_progresso';
            else if (status === 'finalizado') dbStatus = 'concluido';
            else if (status === 'planejado') dbStatus = 'planejado';
            else if (status === 'atrasado') dbStatus = 'em_progresso'; // atrasado é tratado visualmente; mantém em_progresso
            else dbStatus = null;

            if (dbStatus === null) {
                return NextResponse.json({ message: 'Status inválido.' }, { status: 400 });
            }

            setClauses.push('status = ?');
            params.push(dbStatus);
        }

        // Atualiza duração em horas (permite salvar apenas horas sem início/fim)
        if (duracao_horas !== undefined) {
            const horasNum = (duracao_horas === '' || duracao_horas === null)
                ? null
                : Number(duracao_horas);
            if (horasNum !== null && Number.isNaN(horasNum)) {
                return NextResponse.json({ message: 'duracao_horas inválida.' }, { status: 400 });
            }
            setClauses.push('duracao_horas = ?');
            params.push(horasNum ?? null);
        }

        // Atualiza prioridade
        if (prioridade !== undefined) {
            const prioridadesValidas = ['baixa', 'media', 'alta', 'critica'];
            if (!prioridadesValidas.includes(prioridade)) {
                return NextResponse.json({ message: 'Prioridade inválida.' }, { status: 400 });
            }
            setClauses.push('prioridade = ?');
            params.push(prioridade);
        }

        if (setClauses.length === 0) {
            return NextResponse.json({ message: 'Nenhum campo para atualizar foi enviado.' }, { status: 400 });
        }

        const UPDATE_QUERY = `UPDATE processo SET ${setClauses.join(', ')} WHERE id = ?`;

        try {
            params.push(processoIdNum);
            const [result] = await connection.query(UPDATE_QUERY, params);

            // Checa se a atualização afetou alguma linha
            // mysql2 retorna um ResultSetHeader para UPDATE/DELETE
            const affectedRows = (result as any)?.affectedRows ?? 0;
            console.log(`UPDATE affectedRows: ${affectedRows}`);

            if (affectedRows === 0) {
                return NextResponse.json({ message: 'Nenhum processo encontrado para o ID informado.' }, { status: 404 });
            }

            return NextResponse.json({ message: 'Datas do processo atualizadas com sucesso!' }, { status: 200 });
        } catch (sqlError: any) {
            // Log detalhado do erro SQL
            console.error('Erro SQL na atualização de processo:', {
                code: sqlError?.code,
                errno: sqlError?.errno,
                sqlState: sqlError?.sqlState,
                sqlMessage: sqlError?.sqlMessage,
                message: sqlError?.message
            });
            return NextResponse.json({ message: 'Erro ao atualizar processo no banco de dados.' }, { status: 500 });
        }

    } catch (error) {
        console.error(`Erro no PUT /api/processos/${processoId}:`, error);
        return NextResponse.json({ message: 'Erro interno do servidor ao atualizar processo.' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão com o DB:', e);
        }
    }
}

// DELETE: Remove um processo específico por ID
export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const resolvedParams = await params;
    const processoId = resolvedParams.id;

    if (!processoId) {
        return NextResponse.json({ message: 'ID do processo é obrigatório.' }, { status: 400 });
    }

    let connection: mysql.Connection | null = null;
    try {
        const processoIdNum = Number(processoId);
        if (Number.isNaN(processoIdNum)) {
            return NextResponse.json({ message: 'ID do processo inválido.' }, { status: 400 });
        }

        connection = await mysql.createConnection(dbConfig);
        const DELETE_QUERY = `DELETE FROM processo WHERE id = ?`;
        const [result] = await connection.query(DELETE_QUERY, [processoIdNum]);

        const affectedRows = (result as any)?.affectedRows ?? 0;
        if (affectedRows === 0) {
            return NextResponse.json({ message: 'Processo não encontrado.' }, { status: 404 });
        }

        return NextResponse.json({ message: 'Processo apagado com sucesso.' }, { status: 200 });
    } catch (error) {
        console.error(`Erro no DELETE /api/processos/${processoId}:`, error);
        return NextResponse.json({ message: 'Erro interno do servidor ao apagar processo.' }, { status: 500 });
    } finally {
        try {
            if (connection) await connection.end();
        } catch (e) {
            console.error('Erro ao encerrar conexão com o DB:', e);
        }
    }
}
