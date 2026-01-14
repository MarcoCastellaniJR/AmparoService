// app/api/processos/route.ts
import { NextResponse, NextRequest } from 'next/server';
import mysql from 'mysql2/promise';

const dbConfig = {  host: "localhost", user: "root", password: "castellani", database: "fabrica" };

// GET: Lista processos de uma peça específica
export async function GET(request: NextRequest) {
    const { searchParams } = new URL(request.url);
    const pecaId = searchParams.get('pecaId');

    if (!pecaId) {
        return NextResponse.json({ message: 'pecaId é obrigatório.' }, { status: 400 });
    }

    try {
        const connection = await mysql.createConnection(dbConfig);
        const [rows] = await connection.query('SELECT * FROM processo WHERE peca_id = ? ORDER BY ordem ASC, id ASC', [pecaId]);
        await connection.end();
        return NextResponse.json(rows);
    } catch (error) {
        console.error("Erro no GET /api/processos:", error);
        return NextResponse.json({ message: 'Erro interno do servidor' }, { status: 500 });
    }
}

// POST: Adiciona um novo processo a uma peça
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { pecaId, nomeProcesso, duracao_horas } = body;

        if (!pecaId || !nomeProcesso) {
            return NextResponse.json({ message: 'pecaId e nomeProcesso são obrigatórios.' }, { status: 400 });
        }

        const connection = await mysql.createConnection(dbConfig);
        
        // Calcular próxima ordem
        const [maxOrdem] = await connection.query<any[]>('SELECT MAX(ordem) as max_ordem FROM processo WHERE peca_id = ?', [pecaId]);
        const proxOrdem = (maxOrdem[0]?.max_ordem ?? 0) + 1;
        
        const INSERT_QUERY = `
            INSERT INTO processo (peca_id, nome_processo, duracao_horas, ordem) 
            VALUES (?, ?, ?, ?)
        `;
        const horasNum = (duracao_horas === undefined || duracao_horas === '' || duracao_horas === null) ? null : Number(duracao_horas);
        await connection.query(INSERT_QUERY, [pecaId, nomeProcesso, horasNum, proxOrdem]);
        await connection.end();

        return NextResponse.json({ message: 'Processo adicionado com sucesso!' }, { status: 201 });

    } catch (error) {
        console.error("Erro no POST /api/processos:", error);
        return NextResponse.json({ message: 'Erro interno do servidor ao adicionar processo.' }, { status: 500 });
    }
}

// PATCH: Reordena processos de uma peça
export async function PATCH(request: NextRequest) {
    try {
        const body = await request.json();
        const { processoId, direcao, pecaId } = body; // direcao: 'up' ou 'down'

        if (!processoId || !direcao || !pecaId) {
            return NextResponse.json({ message: 'processoId, direcao e pecaId são obrigatórios.' }, { status: 400 });
        }

        const connection = await mysql.createConnection(dbConfig);
        
        // Buscar todos os processos ordenados
        const [processos] = await connection.query<any[]>(
            'SELECT id, ordem FROM processo WHERE peca_id = ? ORDER BY ordem ASC, id ASC',
            [pecaId]
        );

        const idx = processos.findIndex(p => p.id === processoId);
        if (idx === -1) {
            await connection.end();
            return NextResponse.json({ message: 'Processo não encontrado.' }, { status: 404 });
        }

        // Trocar ordem com vizinho
        let trocados: { id: number, ordem: number }[] = [];
        if (direcao === 'up' && idx > 0) {
            const temp = processos[idx].ordem;
            processos[idx].ordem = processos[idx - 1].ordem;
            processos[idx - 1].ordem = temp;
            trocados = [processos[idx], processos[idx - 1]];
        } else if (direcao === 'down' && idx < processos.length - 1) {
            const temp = processos[idx].ordem;
            processos[idx].ordem = processos[idx + 1].ordem;
            processos[idx + 1].ordem = temp;
            trocados = [processos[idx], processos[idx + 1]];
        } else {
            await connection.end();
            return NextResponse.json({ message: 'Não é possível mover nessa direção.' }, { status: 400 });
        }

        // Atualizar apenas os dois processos trocados
        await Promise.all(trocados.map(p =>
            connection.query('UPDATE processo SET ordem = ? WHERE id = ?', [p.ordem, p.id])
        ));
        await connection.end();

        return NextResponse.json({ 
            message: 'Ordem atualizada com sucesso!',
            processos: processos
        }, { status: 200 });

    } catch (error) {
        console.error("Erro no PATCH /api/processos:", error);
        return NextResponse.json({ message: 'Erro interno do servidor ao reordenar processo.' }, { status: 500 });
    }
}
