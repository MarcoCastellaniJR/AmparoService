"use client";
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import './erp.isolated.css';

type FiltroTempo = '1dia' | '3dias' | '1semana' | 'mes';

interface Processo {
    id: number;
    nome: string;
}

interface Peca {
    id: number;
    nome: string;
    processos: Processo[];
}

interface OrdemServico {
    id: number;
    codigo: string;
    status: 'ativa' | 'inativa';
    pecas: Peca[];
}

const ERP = () => {
    const router = useRouter();
    const [filtroSelecionado, setFiltroSelecionado] = useState<FiltroTempo>('1semana');
    const [dataOffset, setDataOffset] = useState<number>(0); // Offset de dias a partir de hoje
    const [osAberta, setOsAberta] = useState<number | null>(null);
    const [pecaAberta, setPecaAberta] = useState<number | null>(null);
    const [processoSelecionado, setProcessoSelecionado] = useState<number | null>(null);
    const [modalAberto, setModalAberto] = useState<boolean>(false);
    const [modalProcesso, setModalProcesso] = useState<any | null>(null); // guarda alocação completa
    const [editandoDatas, setEditandoDatas] = useState<boolean>(false);
    const [dataInicioEdit, setDataInicioEdit] = useState<string>('');
    const [dataFimEdit, setDataFimEdit] = useState<string>('');

    // Função para gerar dias baseado no filtro e offset
    const gerarDias = () => {
        const hoje = new Date();
        hoje.setHours(0, 0, 0, 0); // Normaliza para início do dia
        
        let dataInicio = new Date(hoje);
        const dias = [];
        let numDias = 1;

        switch (filtroSelecionado) {
            case '1dia':
                numDias = 1;
                dataInicio.setDate(hoje.getDate() + dataOffset);
                break;
            case '3dias':
                numDias = 3;
                dataInicio.setDate(hoje.getDate() + dataOffset);
                break;
            case '1semana':
                numDias = 7;
                dataInicio.setDate(hoje.getDate() + (dataOffset * 7));
                break;
            case 'mes':
                // Para mês, mostramos o mês completo baseado no offset
                const mesReferencia = new Date(hoje.getFullYear(), hoje.getMonth() + dataOffset, 1);
                dataInicio = new Date(mesReferencia.getFullYear(), mesReferencia.getMonth(), 1);
                numDias = new Date(mesReferencia.getFullYear(), mesReferencia.getMonth() + 1, 0).getDate();
                break;
        }

        for (let i = 0; i < numDias; i++) {
            const dia = new Date(dataInicio);
            dia.setDate(dataInicio.getDate() + i);
            dias.push({
                data: dia,
                diaSemana: dia.toLocaleDateString('pt-BR', { weekday: 'short' }),
                diaNumero: dia.getDate(),
                mes: dia.toLocaleDateString('pt-BR', { month: 'short' }),
                ano: dia.getFullYear()
            });
        }

        return dias;
    };

    // Funções de navegação
    const voltarPeriodo = () => {
        setDataOffset(prev => prev - 1);
    };

    const avancarPeriodo = () => {
        setDataOffset(prev => prev + 1);
    };

    const voltarParaHoje = () => {
        setDataOffset(0);
    };

    // Reset offset quando mudar filtro
    const handleFiltroChange = (filtro: FiltroTempo) => {
        setFiltroSelecionado(filtro);
        setDataOffset(0);
    };

    const [loading, setLoading] = useState(false);
    const [loadingOrdens, setLoadingOrdens] = useState(false);
    const [alocacoes, setAlocacoes] = useState<any[]>([]);
    const [ordens, setOrdens] = useState<OrdemServico[]>([]);

    const dias = gerarDias();

    // Buscar estrutura completa das OS ativas (uma vez ao carregar)
    useEffect(() => {
        fetchOrdensCompletas();
    }, []);

    // Buscar alocações (processos com datas) quando mudar filtro/período
    useEffect(() => {
        fetchAlocacoes();
    }, [filtroSelecionado, dataOffset]);

    const fetchOrdensCompletas = async () => {
        setLoadingOrdens(true);
        try {
            const response = await fetch('/api/erp/ordens-completas');
            
            if (!response.ok) {
                console.error('Erro ao buscar ordens completas:', response.status);
                return;
            }

            const data = await response.json();
            console.log('📦 Estrutura completa recebida:', data.length, 'registros');

            // Organizar em hierarquia OS > Peças > Processos
            const ordensMap = new Map<number, OrdemServico>();

            data.forEach((row: any) => {
                // Criar ou recuperar OS
                if (!ordensMap.has(row.os_id)) {
                    ordensMap.set(row.os_id, {
                        id: row.os_id,
                        codigo: row.os_codigo,
                        status: row.os_status,
                        pecas: []
                    });
                }

                const ordem = ordensMap.get(row.os_id)!;

                // Se não tem peça, pula (OS sem peças)
                if (!row.peca_id) return;

                // Criar ou recuperar Peça
                let peca = ordem.pecas.find(p => p.id === row.peca_id);
                if (!peca) {
                    peca = {
                        id: row.peca_id,
                        nome: row.peca_nome,
                        processos: []
                    };
                    ordem.pecas.push(peca);
                }

                // Se não tem processo, pula (Peça sem processos)
                if (!row.processo_id) return;

                // Adicionar processo se não existe
                const processoExiste = peca.processos.find(p => p.id === row.processo_id);
                if (!processoExiste) {
                    peca.processos.push({
                        id: row.processo_id,
                        nome: row.nome_processo
                    });
                }
            });

            const ordensArray = Array.from(ordensMap.values());
            console.log('🎯 Todas as OS ativas:', ordensArray.length);
            setOrdens(ordensArray);

        } catch (error) {
            console.error('Erro ao buscar ordens completas:', error);
        } finally {
            setLoadingOrdens(false);
        }
    };

    const fetchAlocacoes = async () => {
        setLoading(true);
        try {
            const diasList = gerarDias();
            if (diasList.length === 0) return;

            // Formatar datas para MySQL (YYYY-MM-DD HH:MM:SS)
            const dataInicio = new Date(diasList[0].data);
            dataInicio.setHours(0, 0, 0, 0);
            const dataFim = new Date(diasList[diasList.length - 1].data);
            dataFim.setHours(23, 59, 59, 999);

            const formatoMySQL = (date: Date) => {
                return date.toISOString().slice(0, 19).replace('T', ' ');
            };

            const response = await fetch(
                `/api/erp/alocacoes?dataInicio=${formatoMySQL(dataInicio)}&dataFim=${formatoMySQL(dataFim)}`
            );

            if (!response.ok) {
                console.error('Erro ao buscar alocações:', response.status);
                return;
            }

            const data = await response.json();
            
            // Debug: Log dos dados recebidos
            console.log('📊 Alocações no período:', data.length, 'registros');
            if (data.length > 0) {
                console.log('📋 Primeira alocação:', data[0]);
            }
            
            setAlocacoes(data);
        } catch (error) {
            console.error('Erro ao buscar alocações:', error);
        } finally {
            setLoading(false);
        }
    };

    // Dados mockados para visualização (serão substituídos por dados reais depois)
    // Apenas OS com status 'ativa'
    const ordensMockadas: OrdemServico[] = [
        { 
            id: 1, 
            codigo: 'OS-001', 
            status: 'ativa',
            pecas: [
                { id: 1, nome: 'Peça A', processos: [{ id: 1, nome: 'Torno CNC' }, { id: 2, nome: 'Fresadora' }] },
                { id: 2, nome: 'Peça B', processos: [{ id: 3, nome: 'Montagem' }] }
            ]
        },
        { 
            id: 2, 
            codigo: 'OS-002', 
            status: 'ativa',
            pecas: [
                { id: 3, nome: 'Peça C', processos: [{ id: 4, nome: 'Solda' }, { id: 5, nome: 'Pintura' }] }
            ]
        },
        { 
            id: 3, 
            codigo: 'OS-003', 
            status: 'ativa',
            pecas: [
                { id: 4, nome: 'Peça D', processos: [{ id: 6, nome: 'Torno CNC' }] },
                { id: 5, nome: 'Peça E', processos: [{ id: 7, nome: 'Retificadora' }, { id: 8, nome: 'Montagem' }] }
            ]
        },
    ];

    const toggleOS = (osId: number) => {
        setOsAberta(osAberta === osId ? null : osId);
        setPecaAberta(null); // Fecha peças ao trocar OS
    };

    const togglePeca = (pecaId: number) => {
        setPecaAberta(pecaAberta === pecaId ? null : pecaId);
    };

    const handleProcessoClick = (processoId: number) => {
        // Se clicar no mesmo processo, desmarca
        if (processoSelecionado === processoId) {
            setProcessoSelecionado(null);
            setModalAberto(false);
            setModalProcesso(null);
        } else {
            setProcessoSelecionado(processoId);
            
            // Encontrar a alocação deste processo para ajustar o período
            const alocacao = alocacoes.find(a => a.processo_id === processoId);
            if (alocacao) {
                setModalProcesso(alocacao);
                setModalAberto(true);
                setEditandoDatas(false);
                // Inicializar campos de edição com valores atuais
                if (alocacao.data_inicio_real) {
                    setDataInicioEdit(new Date(alocacao.data_inicio_real).toISOString().slice(0, 16));
                }
                if (alocacao.data_fim_real) {
                    setDataFimEdit(new Date(alocacao.data_fim_real).toISOString().slice(0, 16));
                }
            }
            if (alocacao && alocacao.data_inicio_real) {
                // Ajustar filtro para mostrar o dia do processo
                const dataInicio = new Date(alocacao.data_inicio_real);
                const hoje = new Date();
                hoje.setHours(0, 0, 0, 0);
                dataInicio.setHours(0, 0, 0, 0);
                
                // Calcular offset baseado no filtro atual
                if (filtroSelecionado === '1dia') {
                    const diffDias = Math.floor((dataInicio.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                    setDataOffset(diffDias);
                } else if (filtroSelecionado === '3dias' || filtroSelecionado === '1semana') {
                    const diffDias = Math.floor((dataInicio.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
                    const offset = filtroSelecionado === '1semana' ? Math.floor(diffDias / 7) : diffDias;
                    setDataOffset(offset);
                } else if (filtroSelecionado === 'mes') {
                    const diffMeses = (dataInicio.getFullYear() - hoje.getFullYear()) * 12 + 
                                     (dataInicio.getMonth() - hoje.getMonth());
                    setDataOffset(diffMeses);
                }
            }
        }
    };

    // Atualiza status do processo via API
    // Calcular horas úteis considerando horário comercial
    const calcularHorasUteis = (dataInicio: Date, dataFim: Date): number => {
        const HORA_INICIO_DIA = 7.5; // 07:30
        const HORA_FIM_DIA = 18; // 18:00
        const HORA_ALMOCO_INICIO = 12;
        const HORA_ALMOCO_FIM = 13.5; // 13:30
        
        let horasTotais = 0;
        let dataAtual = new Date(dataInicio);
        
        while (dataAtual < dataFim) {
            // Pular finais de semana
            if (dataAtual.getDay() === 0 || dataAtual.getDay() === 6) {
                dataAtual.setDate(dataAtual.getDate() + 1);
                dataAtual.setHours(HORA_INICIO_DIA, 30, 0, 0);
                continue;
            }
            
            const horaAtual = dataAtual.getHours() + dataAtual.getMinutes() / 60;
            
            // Se está antes do horário comercial, pula para início
            if (horaAtual < HORA_INICIO_DIA) {
                dataAtual.setHours(HORA_INICIO_DIA, 30, 0, 0);
                continue;
            }
            
            // Se passou do horário comercial, vai para próximo dia
            if (horaAtual >= HORA_FIM_DIA) {
                dataAtual.setDate(dataAtual.getDate() + 1);
                dataAtual.setHours(HORA_INICIO_DIA, 30, 0, 0);
                continue;
            }
            
            // Calcular quanto tempo disponível até próximo limite
            let proximoLimite = dataFim;
            let horasDisponiveis = (proximoLimite.getTime() - dataAtual.getTime()) / (1000 * 60 * 60);
            
            // Verificar limite do almoço
            if (horaAtual < HORA_ALMOCO_INICIO && (horaAtual + horasDisponiveis) > HORA_ALMOCO_INICIO) {
                horasDisponiveis = HORA_ALMOCO_INICIO - horaAtual;
                horasTotais += horasDisponiveis;
                dataAtual = new Date(dataAtual.getTime() + horasDisponiveis * 3600000);
                dataAtual.setHours(HORA_ALMOCO_FIM, 30, 0, 0); // Pula almoço
                continue;
            }
            
            // Se está no horário de almoço, pula
            if (horaAtual >= HORA_ALMOCO_INICIO && horaAtual < HORA_ALMOCO_FIM) {
                dataAtual.setHours(HORA_ALMOCO_FIM, 30, 0, 0);
                continue;
            }
            
            // Verificar limite do fim do dia
            if (horaAtual < HORA_FIM_DIA && (horaAtual + horasDisponiveis) > HORA_FIM_DIA) {
                horasDisponiveis = HORA_FIM_DIA - horaAtual;
                horasTotais += horasDisponiveis;
                dataAtual = new Date(dataAtual.getTime() + horasDisponiveis * 3600000);
                dataAtual.setDate(dataAtual.getDate() + 1);
                dataAtual.setHours(HORA_INICIO_DIA, 30, 0, 0);
                continue;
            }
            
            // Adiciona o tempo restante
            horasTotais += horasDisponiveis;
            break;
        }
        
        return horasTotais;
    };

    const salvarDatasEditadas = async () => {
        if (!modalProcesso) return;
        
        try {
            const res = await fetch(`/api/processos/${modalProcesso.processo_id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    data_inicio_real: dataInicioEdit,
                    data_fim_real: dataFimEdit
                })
            });
            
            if (!res.ok) {
                alert('Erro ao atualizar datas.');
                return;
            }
            
            alert('Datas atualizadas com sucesso!');
            setEditandoDatas(false);
            
            // Recarregar alocações
            await fetchAlocacoes();
            
            // Atualizar modal com novos dados
            const alocacaoAtualizada = alocacoes.find(a => a.processo_id === modalProcesso.processo_id);
            if (alocacaoAtualizada) {
                setModalProcesso(alocacaoAtualizada);
            }
        } catch (e) {
            console.error('Erro ao salvar datas:', e);
            alert('Erro ao salvar datas.');
        }
    };

    const atualizarStatusProcesso = async (processoId: number, novoStatus: 'produzindo' | 'atrasado' | 'finalizado') => {
        try {
            const res = await fetch(`/api/processos/${processoId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: novoStatus })
            });
            if (!res.ok) {
                console.error('Erro ao atualizar status:', await res.text());
                return;
            }
            // Atualiza estado local
            setAlocacoes(prev => prev.map(a => a.processo_id === processoId ? { ...a, processo_status: novoStatus } : a));
            if (modalProcesso && modalProcesso.processo_id === processoId) {
                setModalProcesso({ ...modalProcesso, processo_status: novoStatus });
            }
        } catch (e) {
            console.error('Falha ao atualizar status:', e);
        }
    };

    // Marca automaticamente como atrasado se passou do fim e não foi finalizado
    useEffect(() => {
        const timer = setInterval(() => {
            const agora = new Date();
            alocacoes.forEach(a => {
                if (!a.data_fim_real) return;
                const fim = new Date(a.data_fim_real);
                if (agora > fim && a.processo_status !== 'finalizado' && a.processo_status !== 'atrasado') {
                    atualizarStatusProcesso(a.processo_id, 'atrasado');
                }
            });
        }, 60000); // checa a cada 60s
        return () => clearInterval(timer);
    }, [alocacoes]);

    // Finaliza todos os processos de uma peça
    const handleFinalizarPeca = async (pecaId: number, pecaNome: string) => {
        const confirmacao = confirm(`Deseja realmente finalizar TODOS os processos da peça "${pecaNome}"?`);
        if (!confirmacao) return;

        try {
            // Buscar processos desta peça
            const processosDaPeca = alocacoes.filter(a => a.peca_id === pecaId);
            if (processosDaPeca.length === 0) {
                alert('Nenhum processo encontrado para esta peça.');
                return;
            }

            // Atualizar todos para finalizado
            const promises = processosDaPeca.map(proc =>
                fetch(`/api/processos/${proc.processo_id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: 'finalizado' })
                })
            );

            await Promise.all(promises);

            // Atualizar estado local
            setAlocacoes(prev => prev.map(a =>
                a.peca_id === pecaId ? { ...a, processo_status: 'concluido' } : a
            ));

            alert('Todos os processos da peça foram finalizados!');
            fetchAlocacoes(); // Recarregar para garantir consistência
        } catch (error) {
            console.error('Erro ao finalizar processos da peça:', error);
            alert('Erro ao finalizar processos. Tente novamente.');
        }
    };



    return (
        <div className="erp-container">
            {/* Cabeçalho com filtros */}
            <div className="erp-header">
                <button className="btn-navegar-pagina" onClick={() => router.push('/ADD_OS')} title="Ir para ADD OS">
                    📋 ADD OS
                </button>
                <h1 className="erp-title">Planejamento ERP</h1>
                
                <div className="erp-controles">
                    {/* Seta Voltar */}
                    <button className="nav-btn" onClick={voltarPeriodo} title="Voltar período">
                        ◀
                    </button>

                    {/* Filtros */}
                    <div className="erp-filtros">
                        <button
                            className={`filtro-btn ${filtroSelecionado === '1dia' ? 'active' : ''}`}
                            onClick={() => handleFiltroChange('1dia')}
                        >
                            1 Dia
                        </button>
                        <button
                            className={`filtro-btn ${filtroSelecionado === '3dias' ? 'active' : ''}`}
                            onClick={() => handleFiltroChange('3dias')}
                        >
                            3 Dias
                        </button>
                        <button
                            className={`filtro-btn ${filtroSelecionado === '1semana' ? 'active' : ''}`}
                            onClick={() => handleFiltroChange('1semana')}
                        >
                            1 Semana
                        </button>
                        <button
                            className={`filtro-btn ${filtroSelecionado === 'mes' ? 'active' : ''}`}
                            onClick={() => handleFiltroChange('mes')}
                        >
                            Mês
                        </button>
                    </div>

                    {/* Seta Avançar */}
                    <button className="nav-btn" onClick={avancarPeriodo} title="Avançar período">
                        ▶
                    </button>

                    {/* Atualizar manualmente */}
                    <button className="hoje-btn" onClick={() => { fetchOrdensCompletas(); fetchAlocacoes(); }} title="Atualizar dados e checagens">
                        Atualizar
                    </button>

                    {/* Botão Hoje */}
                    {dataOffset !== 0 && (
                        <button className="hoje-btn" onClick={voltarParaHoje}>
                            Hoje
                        </button>
                    )}
                </div>

                {/* Indicador do período atual */}
                <div className="periodo-info">
                    {dias.length > 0 && (
                        <span>
                            {filtroSelecionado === 'mes' 
                                ? `${dias[0].mes.charAt(0).toUpperCase() + dias[0].mes.slice(1)} ${dias[0].ano}`
                                : `${dias[0].diaNumero} ${dias[0].mes} - ${dias[dias.length - 1].diaNumero} ${dias[dias.length - 1].mes}`
                            }
                        </span>
                    )}
                </div>
            </div>

            {/* Container principal do calendário */}
            <div className="erp-calendario">
                {/* Coluna lateral com OS/Peças/Processos */}
                <div className="erp-sidebar">
                    <div className="sidebar-header">
                        <span>Ordens de Serviço Ativas</span>
                    </div>
                    <div className="sidebar-content">
                        {loadingOrdens && <div style={{ padding: '20px', textAlign: 'center', color: '#7f8c8d' }}>Carregando...</div>}
                        {!loadingOrdens && ordens.length === 0 && (
                            <div style={{ padding: '20px', textAlign: 'center', color: '#7f8c8d' }}>
                                Nenhuma OS ativa encontrada
                            </div>
                        )}
                        {!loadingOrdens && ordens.map((ordem) => (
                            <div key={ordem.id} className="ordem-grupo">
                                <div 
                                    className={`ordem-header ${osAberta === ordem.id ? 'aberta' : ''}`}
                                    onClick={() => toggleOS(ordem.id)}
                                >
                                    <span className="arrow">{osAberta === ordem.id ? '▼' : '▶'}</span>
                                    <strong>{ordem.codigo}</strong>
                                </div>
                                
                                {/* Peças (aparecem apenas se OS estiver aberta) */}
                                {osAberta === ordem.id && (
                                    <div className="pecas-container">
                                        {ordem.pecas.map((peca) => (
                                            <div key={peca.id} className="peca-grupo">
                                                <div 
                                                    className={`peca-nome ${pecaAberta === peca.id ? 'aberta' : ''}`}
                                                >
                                                    <div onClick={() => togglePeca(peca.id)} style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1 }}>
                                                        <span className="arrow">{pecaAberta === peca.id ? '▼' : '▶'}</span>
                                                        {peca.nome}
                                                    </div>
                                                    <button
                                                        className="btn-finalizar-peca"
                                                        title="Finalizar todos os processos desta peça"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleFinalizarPeca(peca.id, peca.nome);
                                                        }}
                                                    >
                                                        ✓
                                                    </button>
                                                </div>
                                                
                                                {/* Processos (aparecem apenas se peça estiver aberta) */}
                                                {pecaAberta === peca.id && (
                                                    <div className="processos-container">
                                                        {peca.processos.map((processo) => {
                                                            // Buscar alocação para obter status
                                                            const alocacao = alocacoes.find(a => a.processo_id === processo.id);
                                                            const statusClass = (() => {
                                                                if (!alocacao || !alocacao.data_inicio_real || !alocacao.data_fim_real) return '';
                                                                const agora = new Date();
                                                                const inicio = new Date(alocacao.data_inicio_real);
                                                                const fim = new Date(alocacao.data_fim_real);
                                                                const status = alocacao.processo_status;
                                                                if (status === 'atrasado') return 'status-vermelho';
                                                                if (status === 'concluido') return 'status-azul';
                                                                if (status === 'produzindo') return 'status-verde';
                                                                if (status === 'em_progresso') { if (agora > fim) return 'status-vermelho'; return 'status-laranja'; }
                                                                if (status === 'planejado' && agora > inicio) return 'status-amarelo';
                                                                return '';
                                                            })();
                                                            return (
                                                                <div 
                                                                    key={processo.id} 
                                                                    className={`processo-item ${statusClass} ${
                                                                        processoSelecionado === processo.id ? 'selecionado' : ''
                                                                    }`}
                                                                    onClick={() => handleProcessoClick(processo.id)}
                                                                >
                                                                    {processo.nome}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                {/* Grid do calendário com dias */}
                <div className="erp-timeline">
                    {/* Conteúdo por dia com empilhamento compacto */}
                    <div className="timeline-content" style={{ display: 'flex' }}>
                        {dias.map((dia, diaIdx) => {
                            // Indica horas extras: alguma alocação deste dia com fim após 18:00
                            const hasOvertime = alocacoes.some(a => {
                                if (!a.data_fim_real) return false;
                                const fim = new Date(a.data_fim_real);
                                const sameDay = fim.getFullYear() === dia.data.getFullYear() && fim.getMonth() === dia.data.getMonth() && fim.getDate() === dia.data.getDate();
                                const afterSix = fim.getHours() > 18 || (fim.getHours() === 18 && fim.getMinutes() > 0);
                                return sameDay && afterSix;
                            });
                            const janelaInicio = new Date(dia.data); janelaInicio.setHours(7,30,0,0);
                            const janelaFim = new Date(dia.data); janelaFim.setHours(18,0,0,0);
                            const totalJanelaMin = (janelaFim.getTime() - janelaInicio.getTime()) / (1000*60);

                            // Alocações que intersectam este dia
                            const dayAllocations = alocacoes.filter(a => {
                                if (!a.data_inicio_real || !a.data_fim_real) return false;
                                const ai = new Date(a.data_inicio_real);
                                const af = new Date(a.data_fim_real);
                                const dia0 = new Date(dia.data); dia0.setHours(0,0,0,0);
                                const diaEnd = new Date(dia.data); diaEnd.setHours(23,59,59,999);
                                return !(af < dia0 || ai > diaEnd);
                            }).sort((a,b) => new Date(a.data_inicio_real).getTime() - new Date(b.data_inicio_real).getTime());

                            // calcular faixa de almoço (12:00–13:30) em relação à janela do dia
                            const almocoInicio = new Date(dia.data); almocoInicio.setHours(12,0,0,0);
                            const almocoFim = new Date(dia.data); almocoFim.setHours(13,30,0,0);
                            const almocoStartMin = (almocoInicio.getTime() - janelaInicio.getTime()) / (1000*60);
                            const almocoDurMin = (almocoFim.getTime() - almocoInicio.getTime()) / (1000*60);
                            const lunchStyle: React.CSSProperties = {
                                position: 'absolute',
                                left: `${(almocoStartMin / totalJanelaMin) * 100}%`,
                                width: `${(almocoDurMin / totalJanelaMin) * 100}%`,
                                top: 0,
                                bottom: 0
                            };

                            return (
                                <div key={`${dia.diaNumero}-${dia.mes}`} className="timeline-day-column">
                                    {/* Cabeçalho do dia */}
                                    <div className={`dia-header ${hasOvertime ? 'overtime' : ''}`}>
                                        <div className="dia-semana">{dia.diaSemana}</div>
                                        <div className="dia-numero">{dia.diaNumero}</div>
                                        <div className="dia-mes">{dia.mes}</div>
                                    </div>
                                    {/* Célula de tarefas com linhas por funcionário */}
                                    <div className="timeline-cell" style={{ alignItems: 'stretch' }}>
                                        <div className="lunch-band" style={lunchStyle} />
                                        {(() => {
                                            const funcionariosUnique = Array.from(new Map(dayAllocations.map(a => [a.funcionario_id, a.funcionario_nome || 'Sem funcionário'])).entries());
                                            return funcionariosUnique.map(([funcId, funcNome], laneIdx) => {
                                                const laneHeight = 60; // min 50px + padding
                                                const laneStyle: React.CSSProperties = { position: 'relative', height: `${laneHeight}px`, marginBottom: '6px' };
                                                const alocs = dayAllocations.filter(a => Number(a.funcionario_id) === Number(funcId));
                                                return (
                                                    <div key={`lane-${funcId}-${diaIdx}`} className="func-lane" style={laneStyle}>
                                                        {alocs.map((alocacao:any) => {
                                                            const procInicio = new Date(alocacao.data_inicio_real);
                                                            const procFim = new Date(alocacao.data_fim_real);
                                                            const sliceStart = procInicio > janelaInicio ? procInicio : janelaInicio;
                                                            const sliceEnd = procFim < janelaFim ? procFim : janelaFim;
                                                            const startMin = Math.max(0, (sliceStart.getTime() - janelaInicio.getTime()) / (1000*60));
                                                            const durMin = Math.max(0, (sliceEnd.getTime() - sliceStart.getTime()) / (1000*60));

                                                            const diaInicioProc = new Date(procInicio); diaInicioProc.setHours(0,0,0,0);
                                                            const diaFimProc = new Date(procFim); diaFimProc.setHours(0,0,0,0);
                                                            const totalDias = Math.round((diaFimProc.getTime() - diaInicioProc.getTime()) / (1000*60*60*24)) + 1;
                                                            const diaAtual = new Date(dia.data); diaAtual.setHours(0,0,0,0);
                                                            const parteIdx = Math.round((diaAtual.getTime() - diaInicioProc.getTime()) / (1000*60*60*24)) + 1;

                                                            const style: React.CSSProperties = {
                                                                position: 'absolute',
                                                                left: `${(startMin / totalJanelaMin) * 100}%`,
                                                                width: `${(durMin / totalJanelaMin) * 100}%`,
                                                                top: `0px`
                                                            };

                                                            const statusClass = (() => {
                                                                const agora = new Date();
                                                                const inicio = new Date(alocacao.data_inicio_real);
                                                                const fim = new Date(alocacao.data_fim_real);
                                                                const status = alocacao.processo_status;
                                                                if (status === 'atrasado') return 'status-vermelho';
                                                                if (status === 'concluido') return 'status-azul';
                                                                if (status === 'produzindo') return 'status-verde';
                                                                if (status === 'em_progresso') { if (agora > fim) return 'status-vermelho'; return 'status-laranja'; }
                                                                if (status === 'planejado' && agora > inicio) return 'status-amarelo';
                                                                return '';
                                                            })();

                                                            const overtimeHours = (() => {
                                                                const endReal = new Date(alocacao.data_fim_real);
                                                                const extraMs = endReal.getTime() - janelaFim.getTime();
                                                                const extra = extraMs > 0 ? extraMs / (1000*60*60) : 0;
                                                                return extra > 0.05 ? Math.round(extra * 10) / 10 : 0; // round to 0.1h
                                                            })();

                                                            return (
                                                                <div
                                                                    key={alocacao.processo_id}
                                                                    className={`alocacao-card ${statusClass} ${(processoSelecionado === null || processoSelecionado === alocacao.processo_id) ? '' : 'desfocado'} ${processoSelecionado === alocacao.processo_id ? 'selecionado' : ''} ${(!alocacao.data_inicio_real || !alocacao.data_fim_real || !alocacao.funcionario_id) ? 'card-incompleto' : ''} ${(osAberta && alocacao.os_id !== osAberta) ? 'desfocado-os' : ''}`}
                                                                    style={style}
                                                                    onClick={() => handleProcessoClick(alocacao.processo_id)}
                                                                >
                                                                    <div className="funcionario-badge">
                                                                        {funcNome}
                                                                    </div>
                                                                    <div className="ident-info">
                                                                        {alocacao.os_codigo ? `${alocacao.os_codigo}` : ''}
                                                                        {alocacao.peca_nome ? ` • ${alocacao.peca_nome}` : ''}
                                                                        {alocacao.nome_processo ? ` • ${alocacao.nome_processo}` : ''}
                                                                    </div>
                                                                    <div className="tempo-info">
                                                                        {sliceStart.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                                        {' - '}
                                                                        {sliceEnd.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                                                        {totalDias > 1 ? ` • ${parteIdx}/${totalDias}` : ''}
                                                                        {overtimeHours ? ` • +${overtimeHours}h` : ''}
                                                                    </div>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                );
                                            });
                                        })()}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
            {modalAberto && modalProcesso && (
                <div className="modal-overlay" onClick={() => { setModalAberto(false); setProcessoSelecionado(null); setModalProcesso(null); setEditandoDatas(false); }}>
                    <div className="modal-card" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <strong>{modalProcesso.nome_processo}</strong>
                            <button className="modal-close" onClick={() => { setModalAberto(false); setProcessoSelecionado(null); setModalProcesso(null); setEditandoDatas(false); }}>✕</button>
                        </div>
                        <div className="modal-body">
                            <div className="modal-row"><span>OS:</span> {modalProcesso.os_codigo} {modalProcesso.os_descricao ? `- ${modalProcesso.os_descricao}` : ''}</div>
                            <div className="modal-row"><span>Peça:</span> {modalProcesso.peca_nome}</div>
                            <div className="modal-row"><span>Funcionário:</span> {modalProcesso.funcionario_nome || 'Sem funcionário'}</div>
                            
                            {editandoDatas ? (
                                <>
                                    <div className="modal-row">
                                        <span>Início:</span>
                                        <input 
                                            type="datetime-local" 
                                            value={dataInicioEdit}
                                            onChange={(e) => setDataInicioEdit(e.target.value)}
                                            style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #bdc3c7' }}
                                        />
                                    </div>
                                    <div className="modal-row">
                                        <span>Fim:</span>
                                        <input 
                                            type="datetime-local" 
                                            value={dataFimEdit}
                                            onChange={(e) => setDataFimEdit(e.target.value)}
                                            style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #bdc3c7' }}
                                        />
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="modal-row"><span>Início:</span> {new Date(modalProcesso.data_inicio_real).toLocaleString('pt-BR')}</div>
                                    <div className="modal-row"><span>Fim:</span> {new Date(modalProcesso.data_fim_real).toLocaleString('pt-BR')}</div>
                                </>
                            )}
                            
                            {(() => {
                                if (!modalProcesso.data_inicio_real || !modalProcesso.data_fim_real) return null;
                                const inicio = editandoDatas ? new Date(dataInicioEdit) : new Date(modalProcesso.data_inicio_real);
                                const fim = editandoDatas ? new Date(dataFimEdit) : new Date(modalProcesso.data_fim_real);
                                const horasUteis = calcularHorasUteis(inicio, fim).toFixed(2);
                                return (
                                    <div className="modal-row"><span>Horas úteis:</span> {horasUteis} h</div>
                                );
                            })()}
                            <div className="modal-row"><span>Status atual:</span> {modalProcesso.processo_status || 'planejado'}</div>
                        </div>
                        <div className="modal-actions">
                            {editandoDatas ? (
                                <>
                                    <button className="btn verde" onClick={salvarDatasEditadas}>✓ Salvar Datas</button>
                                    <button className="btn cinza" onClick={() => setEditandoDatas(false)}>✕ Cancelar</button>
                                </>
                            ) : (
                                <>
                                    <button className="btn verde" onClick={() => setEditandoDatas(true)}>✏️ Editar Datas</button>
                                    <button className="btn laranja" onClick={() => atualizarStatusProcesso(modalProcesso.processo_id, 'produzindo')}>Produzindo</button>
                                    <button className="btn vermelho" onClick={() => atualizarStatusProcesso(modalProcesso.processo_id, 'atrasado')}>Atrasado</button>
                                    <button className="btn azul" onClick={() => atualizarStatusProcesso(modalProcesso.processo_id, 'finalizado')}>Finalizado</button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default ERP;