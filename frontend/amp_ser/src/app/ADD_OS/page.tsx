"use client";
import React, { useState, useEffect } from "react";
import axios from 'axios';
import './add_os_new.scss';
import './modal_planejamento.css';

var MAQUINAS = [
    "Torno CNC",
    "Centro de Usinagem",
    "Fresadora",
    "Retificadora",
    "Mandrilhadora",
    "Montagem",
    "Solda",
    "Pintura"
];

interface OrdemDeServico {
    id: number;
    codigo_os: string;
    descricao: string;
    status: 'ativa' | 'inativa';
    data_inicio: string | null;
    data_fim: string | null;
}

interface Peca {
    id: number;
    nome: string;
    os_id: number;
    status: 'ativa' | 'inativa';
}

interface Processo {
    id: number;
    peca_id: number;
    nome_processo: string;
    status: 'planejado' | 'em_progresso' | 'concluido';
    data_inicio_real: string | null;
    data_fim_real: string | null;
    funcionario_id: number | null;
    duracao_horas: number | null;
    ordem: number;
    prioridade: 'baixa' | 'media' | 'alta' | 'critica';
}

interface Funcionario {
    id: number;
    nome: string;
}

const ADD_OS = () => {
    const [osType, setOsType] = useState<"nova" | "existente">("nova");
    const [ordens, setOrdens] = useState<OrdemDeServico[]>([]);
    const [loading, setLoading] = useState(false);
    const [erro, setErro] = useState<string | null>(null);
    const [selectedOsId, setSelectedOsId] = useState<number | string>("");
    const [nomeNovaPeca, setNomeNovaPeca] = useState('');
    const [pecas, setPecas] = useState<Peca[]>([]);
    const [selectedPecaId, setSelectedPecaId] = useState<number | string>("");
    const [codigoNovaOsInput, setCodigoNovaOsInput] = useState('');
    const [descricaoNovaOs, setDescricaoNovaOs] = useState('');
    const [processos, setProcessos] = useState<Processo[]>([]);
    const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
    const [processoCustom, setProcessoCustom] = useState('');
    const [osDataInicio, setOsDataInicio] = useState('');
    const [osDataFim, setOsDataFim] = useState('');
    const [modalPlanejamentoAberto, setModalPlanejamentoAberto] = useState(false);
    const [osSelecionadasParaPlanejar, setOsSelecionadasParaPlanejar] = useState<Set<number>>(new Set());

    // --- FUNÇÕES DE API ---
    const fetchOrdensDeServico = async () => {
        setLoading(true);
        setErro(null);
        try {
            const response = await axios.get<OrdemDeServico[]>('/api/ordens-servico');
            setOrdens(response.data);
        } catch (err) {
            setErro('Falha ao carregar as ordens de serviço.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const fetchPecasDaOs = async (osId: number | string) => {
        if (!osId) return;
        setLoading(true);
        try {
            const response = await axios.get<Peca[]>(`/api/pecas?osId=${osId}`);
            setPecas(response.data);
        } catch (err) {
            console.error(`Erro ao buscar peças da OS ${osId}:`, err);
            setPecas([]);
        } finally {
            setLoading(false);
        }
    };

    const handleSalvarPrioridade = async (idProcesso: number) => {
        const selectPrioridade = document.getElementById(`prioridade-${idProcesso}`) as HTMLSelectElement | null;
        const prioridade = selectPrioridade?.value;

        if (!prioridade) {
            alert('Selecione uma prioridade.');
            return;
        }

        try {
            await axios.put(`/api/processos/${idProcesso}`, {
                prioridade: prioridade
            });
            alert('Prioridade atualizada com sucesso!');
            if (selectedPecaId) {
                fetchProcessosDaPeca(selectedPecaId);
            }
        } catch (error) {
            console.error('Erro ao atualizar prioridade:', error);
            alert('Erro ao atualizar prioridade.');
        }
    };

    const handleSalvarDatas = async (idProcesso: number) => {
        const inputInicio = document.getElementById(`inicio-${idProcesso}`) as HTMLInputElement | null;
        const inputFim = document.getElementById(`fim-${idProcesso}`) as HTMLInputElement | null;
        const selectFuncionario = document.getElementById(`funcionario-${idProcesso}`) as HTMLSelectElement | null;
        const inputHoras = document.getElementById(`horas-${idProcesso}`) as HTMLInputElement | null;

        const dataInicioValue = inputInicio?.value ?? '';
        const dataFimValue = inputFim?.value ?? '';
        const funcionarioId = selectFuncionario?.value ?? '';
        let horasValue = inputHoras?.value ?? '';

        // Converter formato HH:MM ou H:MM para decimal
        if (horasValue && horasValue.includes(':')) {
            const [horas, minutos] = horasValue.split(':').map(Number);
            if (!isNaN(horas) && !isNaN(minutos)) {
                horasValue = (horas + minutos / 60).toFixed(2);
            } else {
                alert('Formato de horas inválido. Use HH:MM (ex: 4:30) ou decimal (ex: 4.5)');
                return;
            }
        }

        console.log('📝 Valores capturados:', { dataInicioValue, dataFimValue, funcionarioId, horasValue });

        // Funcionário é sempre obrigatório
        if (!funcionarioId || funcionarioId === '') {
            alert("Por favor, selecione um funcionário.");
            return;
        }

        // Se não preencheu horas úteis, início e fim são obrigatórios
        if (!horasValue && (!dataInicioValue || !dataFimValue)) {
            alert("As datas de início e fim são obrigatórias (ou preencha apenas as horas úteis).");
            return;
        }

        // Se preencheu datas, validar consistência
        if (dataInicioValue && dataFimValue) {
            const dataInicio = new Date(dataInicioValue);
            const dataFim = new Date(dataFimValue);

            if (dataFim <= dataInicio) {
                alert("A data/hora de fim deve ser posterior à data/hora de início.");
                return;
            }
        }

        // Verificar conflito de funcionário se houver funcionário selecionado E datas preenchidas
        if (funcionarioId && funcionarioId !== '' && dataInicioValue && dataFimValue) {
            console.log('🔍 Verificando conflito para funcionário:', funcionarioId, 'de', dataInicioValue, 'até', dataFimValue);
            try {
                const conflictRes = await fetch('/api/funcionarios/verificar-conflito', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        funcionarioId: Number(funcionarioId),
                        dataInicio: dataInicioValue,
                        dataFim: dataFimValue,
                        processoIdAtual: idProcesso // Para não detectar conflito com ele mesmo
                    })
                });

                const conflictData = await conflictRes.json();
                console.log('📊 Resposta da verificação:', conflictData);

                // Se houve erro de servidor, não permite continuar
                if (!conflictRes.ok) {
                    console.error('❌ Erro na API de verificação:', conflictData);
                    alert('Erro ao verificar conflitos de horário. Por favor, verifique a conexão com o banco de dados e tente novamente.');
                    return;
                }

                if (conflictData.conflito) {
                    console.log(`⚠️ Total de conflitos detectados: ${conflictData.detalhes?.length || 0}`);
                    console.log('Detalhes recebidos:', conflictData.detalhes);
                    
                    const funcionarioNome = funcionarios.find(f => f.id === Number(funcionarioId))?.nome || 'Funcionário';
                    const novoInicio = new Date(dataInicioValue).toLocaleString('pt-BR', { 
                        day: '2-digit', month: '2-digit', year: 'numeric', 
                        hour: '2-digit', minute: '2-digit' 
                    });
                    const novoFim = new Date(dataFimValue).toLocaleString('pt-BR', { 
                        day: '2-digit', month: '2-digit', year: 'numeric', 
                        hour: '2-digit', minute: '2-digit' 
                    });
                    
                    let mensagem = `🚫 CONFLITO DE HORÁRIO!\n\n`;
                    mensagem += `TENTATIVA:\n`;
                    mensagem += `${funcionarioNome} de ${novoInicio} até ${novoFim}\n\n`;
                    mensagem += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
                    mensagem += `❌ JÁ ALOCADO EM ${conflictData.detalhes?.length || 0} PROCESSO(S):\n\n`;
                    
                    conflictData.detalhes.forEach((c: any, idx: number) => {
                        const inicio = new Date(c.dataInicio).toLocaleString('pt-BR', { 
                            day: '2-digit', month: '2-digit', year: 'numeric',
                            hour: '2-digit', minute: '2-digit' 
                        });
                        const fim = new Date(c.dataFim).toLocaleString('pt-BR', { 
                            day: '2-digit', month: '2-digit', year: 'numeric',
                            hour: '2-digit', minute: '2-digit' 
                        });
                        mensagem += `${idx + 1}. OS: ${c.codigoOs}\n`;
                        mensagem += `   Peça: ${c.pecaNome}\n`;
                        mensagem += `   Processo: ${c.nomeProcesso}\n`;
                        mensagem += `   📅 Início: ${inicio}\n`;
                        mensagem += `   📅 Término: ${fim}\n\n`;
                    });

                    mensagem += `━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n\n`;
                    mensagem += "💡 SUGESTÃO: Agende após o término do processo existente\n";
                    mensagem += "ou escolha outro funcionário disponível.";
                    alert(mensagem);
                    return; // Impede salvar se houver conflito
                }
            } catch (error) {
                console.error('Erro ao verificar conflito:', error);
                alert('Erro ao verificar disponibilidade do funcionário. Por favor, tente novamente.');
                return;
            }
        } else {
            console.log('⚠️ Nenhum funcionário selecionado - pulando verificação de conflito');
        }

        try {
            const res = await fetch(`/api/processos/${idProcesso}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    data_inicio_real: dataInicioValue,
                    data_fim_real: dataFimValue,
                    funcionario_id: funcionarioId || null,
                    duracao_horas: horasValue ? Number(horasValue) : null,
                }),
            });

            const json = await res.json().catch(() => ({}));

            if (!res.ok) {
                console.error('Resposta do servidor:', res.status, json);
                alert(json?.message || 'Erro ao salvar datas do processo');
                return;
            }

            alert("Datas e funcionário salvos com sucesso!");

            if (selectedPecaId) {
                fetchProcessosDaPeca(selectedPecaId);
            }
        } catch (error) {
            console.error("Erro ao salvar datas:", error);
            alert("Erro ao salvar datas.");
        }
    };

    const handleAtualizarDatasOS = async () => {
        if (!selectedOsId) return;

        const dataInicio = osDataInicio || null;
        const dataFim = osDataFim || null;

        // Validar se fim é posterior ao início
        if (dataInicio && dataFim && new Date(dataFim) <= new Date(dataInicio)) {
            alert('A data de fim deve ser posterior à data de início.');
            return;
        }

        try {
            await axios.put(`/api/ordens-servico/${selectedOsId}`, {
                data_inicio: dataInicio,
                data_fim: dataFim
            });
            alert('Datas da OS atualizadas com sucesso!');
            
            // Atualizar a lista de ordens mas manter os valores nos campos
            await fetchOrdensDeServico();
            
            // Manter os valores nos estados (não limpar)
            // Os estados já têm os valores corretos
        } catch (error) {
            console.error('Erro ao atualizar datas da OS:', error);
            alert('Erro ao atualizar datas da OS.');
        }
    };

    const handleApagarOS = async (osId: number, codigoOs: string) => {
        const confirmacao = confirm(`Deseja realmente APAGAR a OS "${codigoOs}"?\n\nEsta ação apagará todas as peças e processos associados!`);
        if (!confirmacao) return;

        try {
            const res = await axios.delete(`/api/ordens-servico/${osId}`);
            alert('OS apagada com sucesso!');
            
            // Limpar seleção e recarregar lista
            setSelectedOsId('');
            setPecas([]);
            setSelectedPecaId('');
            setProcessos([]);
            fetchOrdensDeServico();
        } catch (error: any) {
            console.error('Erro ao apagar OS:', error);
            const mensagem = error?.response?.data?.message || 'Erro ao apagar OS.';
            alert(mensagem);
        }
    };

    const handleAddPeca = async () => {
        if (!selectedOsId) {
            alert("Por favor, selecione uma OS existente primeiro.");
            return;
        }
        if (!nomeNovaPeca.trim()) {
            alert("O nome da peça não pode ser vazio.");
            return;
        }

        try {
            await axios.post('/api/pecas', {
                osId: selectedOsId,
                nomePeca: nomeNovaPeca
            });
            alert(`Peça "${nomeNovaPeca}" adicionada com sucesso!`);
            setNomeNovaPeca('');
            fetchPecasDaOs(selectedOsId);
        } catch (error) {
            console.error("Erro ao adicionar peça:", error);
            alert("Houve um erro ao adicionar a peça.");
        }
    };

    const handleAddNovaOs = async () => {
        if (!codigoNovaOsInput.trim()) {
            alert("O código da OS não pode ser vazio.");
            return;
        }

        if (!descricaoNovaOs.trim()) {
            alert("A descrição da OS não pode ser vazia.");
            return;
        }

        if (!/^\d+$/.test(codigoNovaOsInput)) {
            alert("Por favor, insira apenas números para o código da OS.");
            return;
        }

        const codigoFinal = `OS-${codigoNovaOsInput}`;

        try {
            const res = await axios.post('/api/ordens-servico', {
                codigoOs: codigoFinal,
                descricao: descricaoNovaOs
            });
            alert(`OS "${codigoFinal}" criada com sucesso!`);
            setCodigoNovaOsInput('');
            setDescricaoNovaOs('');
            
            // Recarregar lista de OS
            await fetchOrdensDeServico();
            
            // Mudar para modo "existente" e selecionar a OS recém-criada
            setOsType('existente');
            
            // Buscar o ID da OS recém criada pelo código
            const ordensRes = await axios.get('/api/ordens-servico');
            const novaOs = ordensRes.data.find((os: OrdemDeServico) => os.codigo_os === codigoFinal);
            if (novaOs) {
                setSelectedOsId(novaOs.id);
                fetchPecasDaOs(novaOs.id);
            }
        } catch (error: any) {
            console.error("Erro ao adicionar nova OS:", error);
            const mensagem = error?.response?.data?.message || "Houve um erro ao adicionar a OS.";
            alert(mensagem);
        }
    };

    const fetchFuncionarios = async () => {
        try {
            const response = await axios.get<Funcionario[]>('/api/funcionarios');
            setFuncionarios(response.data);
        } catch (err) {
            console.error('Erro ao buscar funcionários:', err);
            setFuncionarios([]);
        }
    };

    const fetchProcessosDaPeca = async (pecaId: number | string) => {
        if (!pecaId) return;
        try {
            const response = await axios.get<Processo[]>(`/api/processos?pecaId=${pecaId}`);
            setProcessos(response.data);
        } catch (err) {
            console.error(`Erro ao buscar processos da Peça ${pecaId}:`, err);
            setProcessos([]);
        }
    };

    const handleAddProcesso = async (nomeProcesso: string) => {
        if (!selectedPecaId) {
            alert("Por favor, selecione uma peça primeiro.");
            return;
        }

        try {
            await axios.post('/api/processos', {
                pecaId: selectedPecaId,
                nomeProcesso: nomeProcesso
            });
            fetchProcessosDaPeca(selectedPecaId);
        } catch (error) {
            alert("Houve um erro ao adicionar o processo.");
        }
    };

    const handleAddProcessoCustom = async () => {
        if (!processoCustom.trim()) {
            alert("Digite o nome do processo customizado.");
            return;
        }
        await handleAddProcesso(processoCustom);
        setProcessoCustom('');
    };

    const handleReordenarProcesso = async (processoId: number, direcao: 'up' | 'down') => {
        if (!selectedPecaId) return;
        
        // Atualizar estado local imediatamente para feedback visual
        const idx = processos.findIndex(p => p.id === processoId);
        if (idx === -1) return;
        
        if ((direcao === 'up' && idx === 0) || (direcao === 'down' && idx === processos.length - 1)) {
            return; // Não pode mover
        }

        const novosProcessos = [...processos];
        if (direcao === 'up') {
            [novosProcessos[idx], novosProcessos[idx - 1]] = [novosProcessos[idx - 1], novosProcessos[idx]];
        } else {
            [novosProcessos[idx], novosProcessos[idx + 1]] = [novosProcessos[idx + 1], novosProcessos[idx]];
        }
        setProcessos(novosProcessos);

        try {
            const res = await fetch('/api/processos', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    processoId,
                    direcao,
                    pecaId: selectedPecaId
                })
            });

            if (!res.ok) {
                const json = await res.json().catch(() => ({}));
                alert(json?.message || 'Erro ao reordenar processo.');
                // Reverter em caso de erro
                fetchProcessosDaPeca(selectedPecaId);
                return;
            }
        } catch (error) {
            console.error('Erro ao reordenar processo:', error);
            alert('Erro ao reordenar processo.');
            // Reverter em caso de erro
            fetchProcessosDaPeca(selectedPecaId);
        }
    };

    const handleApagarProcesso = async (idProcesso: number) => {
        if (!confirm('Tem certeza que deseja apagar este processo?')) return;
        try {
            const res = await fetch(`/api/processos/${idProcesso}`, { method: 'DELETE' });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                console.error('Erro ao apagar processo:', res.status, json);
                alert(json?.message || 'Erro ao apagar processo');
                return;
            }
            alert('Processo apagado com sucesso.');
            if (selectedPecaId) {
                fetchProcessosDaPeca(selectedPecaId);
            }
        } catch (err) {
            console.error('Erro ao apagar processo:', err);
            alert('Erro ao apagar processo.');
        }
    };

    useEffect(() => {
        fetchFuncionarios();
    }, []);

    useEffect(() => {
        if (osType === "existente" && ordens.length === 0) {
            fetchOrdensDeServico();
        }
    }, [osType, ordens.length]);

    // Atualizar datas quando OS selecionada ou lista de ordens mudar
    useEffect(() => {
        if (selectedOsId && ordens.length > 0) {
            const osEncontrada = ordens.find(o => o.id === Number(selectedOsId));
            if (osEncontrada) {
                console.log('📅 OS encontrada:', osEncontrada);
                console.log('📅 Data início:', osEncontrada.data_inicio);
                console.log('📅 Data fim:', osEncontrada.data_fim);
                setOsDataInicio(osEncontrada.data_inicio || '');
                setOsDataFim(osEncontrada.data_fim || '');
            } else {
                console.log('⚠️ OS não encontrada no array:', selectedOsId);
            }
        }
    }, [selectedOsId, ordens]);

    const handleOsChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        const newOsId = event.target.value;
        setSelectedOsId(newOsId);
        setPecas([]);
        setSelectedPecaId("");
        setProcessos([]);
        
        // Buscar e setar as datas da OS selecionada
        const osEncontrada = ordens.find(o => o.id === Number(newOsId));
        if (osEncontrada) {
            setOsDataInicio(osEncontrada.data_inicio || '');
            setOsDataFim(osEncontrada.data_fim || '');
        } else {
            setOsDataInicio('');
            setOsDataFim('');
        }
        
        if (newOsId) {
            fetchPecasDaOs(newOsId);
        }
    };

    const handleSelectPeca = (pecaId: number) => {
        setSelectedPecaId(pecaId);
        setProcessos([]);
        fetchProcessosDaPeca(pecaId);
    };

    const handleApagarPecaSelecionada = async () => {
        if (!selectedPecaId) return;
        if (!confirm('Tem certeza que deseja apagar esta peça?')) return;
        try {
            const res = await fetch(`/api/pecas/${selectedPecaId}`, { method: 'DELETE' });
            const json = await res.json().catch(() => ({}));
            if (!res.ok) {
                console.error('Erro ao apagar peça:', res.status, json);
                alert(json?.message || 'Erro ao apagar peça');
                return;
            }
            alert('Peça apagada com sucesso.');
            setSelectedPecaId("");
            setProcessos([]);
            if (selectedOsId) {
                fetchPecasDaOs(selectedOsId);
            }
        } catch (err) {
            console.error('Erro ao apagar peça:', err);
            alert('Erro ao apagar peça.');
        }
    };

    const handleLimparPlanejamento = async () => {
        if (!selectedOsId) {
            alert('Selecione uma OS primeiro.');
            return;
        }

        if (!confirm('Tem certeza que deseja LIMPAR todo o planejamento (datas de início e fim) desta OS?\n\nFuncionários e horas úteis serão mantidos.')) {
            return;
        }

        try {
            // Buscar todos os processos de todas as peças da OS
            const resPecas = await axios.get(`/api/pecas?osId=${selectedOsId}`);
            const todasPecas = resPecas.data;

            for (const peca of todasPecas) {
                const resProcessos = await axios.get(`/api/processos?pecaId=${peca.id}`);
                const processosDaPeca = resProcessos.data;

                for (const proc of processosDaPeca) {
                    await axios.put(`/api/processos/${proc.id}`, {
                        data_inicio_real: null,
                        data_fim_real: null
                    });
                }
            }

            alert('Planejamento limpo com sucesso!');
            if (selectedPecaId) {
                fetchProcessosDaPeca(selectedPecaId);
            }
        } catch (error) {
            console.error('Erro ao limpar planejamento:', error);
            alert('Erro ao limpar planejamento.');
        }
    };

    const abrirModalPlanejamento = () => {
        // Buscar TODAS as OS ativas (sem filtro de datas)
        const osAtivas = ordens.filter(o => o.status === 'ativa');
        if (osAtivas.length === 0) {
            alert('❌ Não há OS ativas para planejar.');
            return;
        }
        setModalPlanejamentoAberto(true);
    };

    const toggleOsParaPlanejar = (osId: number) => {
        const novoSet = new Set(osSelecionadasParaPlanejar);
        if (novoSet.has(osId)) {
            novoSet.delete(osId);
        } else {
            novoSet.add(osId);
        }
        setOsSelecionadasParaPlanejar(novoSet);
    };

    const handlePlanejarOS = async () => {
        if (osSelecionadasParaPlanejar.size === 0) {
            alert('Selecione pelo menos uma OS para planejar.');
            return;
        }

        setModalPlanejamentoAberto(false);

        try {
            const HORA_INICIO_DIA = 7.5;
            const HORA_FIM_DIA = 18;
            const HORA_ALMOCO_INICIO = 12;
            const HORA_ALMOCO_FIM = 13.5;

            // Mapa global de ocupação de funcionários (entre todas as OS)
            const ocupacaoFuncionarios: Map<number, Array<{ inicio: Date, fim: Date, osId: number }>> = new Map();

            // Coletar todos os processos de todas as OS selecionadas
            const todosProcessosGlobal: any[] = [];
            const problemas: string[] = [];

            for (const osId of Array.from(osSelecionadasParaPlanejar)) {
                const osAtual = ordens.find(o => o.id === osId);
                if (!osAtual?.data_inicio || !osAtual?.data_fim) continue;

                const resPecas = await axios.get(`/api/pecas?osId=${osId}`);
                const todasPecas = resPecas.data;

                for (const peca of todasPecas) {
                    const resProcessos = await axios.get(`/api/processos?pecaId=${peca.id}`);
                    const processosDaPeca = resProcessos.data;

                    for (const proc of processosDaPeca) {
                        if (!proc.funcionario_id) {
                            problemas.push(`[OS ${osAtual.codigo_os}] Peça "${peca.nome}" → Processo "${proc.nome_processo}": SEM FUNCIONÁRIO`);
                        }
                        if (!proc.duracao_horas || proc.duracao_horas <= 0) {
                            problemas.push(`[OS ${osAtual.codigo_os}] Peça "${peca.nome}" → Processo "${proc.nome_processo}": SEM HORAS ÚTEIS`);
                        }
                        todosProcessosGlobal.push({ 
                            ...proc, 
                            peca_nome: peca.nome, 
                            os_id: osId, 
                            os_codigo: osAtual.codigo_os,
                            os_data_inicio: new Date(osAtual.data_inicio),
                            os_data_fim: new Date(osAtual.data_fim)
                        });
                    }
                }
            }

            if (problemas.length > 0) {
                alert('❌ NÃO É POSSÍVEL PLANEJAR!\n\nProblemas encontrados:\n\n' + problemas.join('\n'));
                return;
            }

            // Ordenar processos globalmente: prioridade primeiro, depois ordem
            const prioridadeOrdem = { critica: 0, alta: 1, media: 2, baixa: 3 };
            todosProcessosGlobal.sort((a, b) => {
                const prioA = prioridadeOrdem[a.prioridade as keyof typeof prioridadeOrdem] ?? 2;
                const prioB = prioridadeOrdem[b.prioridade as keyof typeof prioridadeOrdem] ?? 2;
                if (prioA !== prioB) return prioA - prioB;
                return a.ordem - b.ordem;
            });

            // Função auxiliar: contar funcionários simultâneos em uma OS específica
            const contarFuncionariosSimultaneosNaOS = (osId: number, inicio: Date, fim: Date): Set<number> => {
                const funcionariosAtivos = new Set<number>();
                ocupacaoFuncionarios.forEach((ocupacoes, funcId) => {
                    const temSobreposicao = ocupacoes.some(ocu => 
                        ocu.osId === osId && !(fim <= ocu.inicio || inicio >= ocu.fim)
                    );
                    if (temSobreposicao) {
                        funcionariosAtivos.add(funcId);
                    }
                });
                return funcionariosAtivos;
            };

            // Função para encontrar próximo slot disponível garantindo uso contínuo do funcionário
            const encontrarProximoSlot = (funcionarioId: number, duracaoHoras: number, osId: number, dataInicioOS: Date, dataFimOS: Date, limitePorOS: number): { inicio: Date, fim: Date } | null => {
                const ocupacao = ocupacaoFuncionarios.get(funcionarioId) || [];

                // Pega última saída do funcionário para continuar imediatamente após
                let lastFim: Date | null = null;
                if (ocupacao.length > 0) {
                    lastFim = ocupacao[ocupacao.length - 1].fim;
                }

                // Cursor inicial = maior entre início da OS e fim do último processo do funcionário
                let cursor = new Date(lastFim && lastFim > dataInicioOS ? lastFim : dataInicioOS);

                // Helper ajuste para horário útil (07:30–12 / 13:30–18)
                const ajustarParaHorarioUtil = (d: Date) => {
                    while (d.getDay() === 0 || d.getDay() === 6) { // fim de semana
                        d.setDate(d.getDate() + 1);
                        d.setHours(HORA_INICIO_DIA, 30, 0, 0);
                    }
                    let horaDec = d.getHours() + d.getMinutes() / 60;
                    if (horaDec < HORA_INICIO_DIA) {
                        d.setHours(HORA_INICIO_DIA, 30, 0, 0);
                    } else if (horaDec >= HORA_ALMOCO_INICIO && horaDec < HORA_ALMOCO_FIM) {
                        d.setHours(HORA_ALMOCO_FIM, 30, 0, 0);
                    } else if (horaDec >= HORA_FIM_DIA) {
                        // Próximo dia útil
                        d.setDate(d.getDate() + 1);
                        d.setHours(HORA_INICIO_DIA, 30, 0, 0);
                        return ajustarParaHorarioUtil(d); // recursivo para pular fim de semana
                    }
                    return d;
                };
                cursor = ajustarParaHorarioUtil(cursor);

                const inicioGlobal = new Date(cursor);
                let horasRestantes = duracaoHoras;
                let fimGlobal = new Date(inicioGlobal);
                const MAX_DIAS = 365;
                let diasPercorridos = 0;

                const avancarParaProximoDiaUtil = (d: Date) => {
                    d.setDate(d.getDate() + 1);
                    d.setHours(HORA_INICIO_DIA, 30, 0, 0);
                    ajustarParaHorarioUtil(d);
                };

                const intervaloConflita = (inicio: Date, fim: Date): boolean => {
                    return ocupacao.some(ocu => !(fim <= ocu.inicio || inicio >= ocu.fim));
                };

                while (horasRestantes > 0 && fimGlobal <= dataFimOS && diasPercorridos < MAX_DIAS) {
                    cursor = ajustarParaHorarioUtil(cursor);
                    const horaDecimal = cursor.getHours() + cursor.getMinutes() / 60;
                    if (horaDecimal >= HORA_FIM_DIA) {
                        avancarParaProximoDiaUtil(cursor);
                        diasPercorridos++;
                        continue;
                    }

                    // Bloco atual: manhã até 12 ou tarde até 18
                    let limiteBloco = new Date(cursor);
                    if (horaDecimal < HORA_ALMOCO_INICIO) {
                        limiteBloco.setHours(HORA_ALMOCO_INICIO, 0, 0, 0);
                    } else if (horaDecimal < HORA_FIM_DIA) {
                        limiteBloco.setHours(HORA_FIM_DIA, 0, 0, 0);
                    }
                    let horasNesteBloco = (limiteBloco.getTime() - cursor.getTime()) / 3600000;
                    if (horasNesteBloco <= 0) {
                        cursor = new Date(limiteBloco);
                        continue;
                    }
                    const horasAlocar = Math.min(horasRestantes, horasNesteBloco);
                    const fimTentativo = new Date(cursor.getTime() + horasAlocar * 3600000);

                    // Conflito de funcionário? mover 30 min
                    if (intervaloConflita(cursor, fimTentativo)) {
                        cursor = new Date(cursor.getTime() + 1800000);
                        continue;
                    }

                    // Limite dinâmico de funcionários simultâneos na mesma OS
                    const funcionariosAtivos = contarFuncionariosSimultaneosNaOS(osId, cursor, fimTentativo);
                    if (funcionariosAtivos.size >= limitePorOS && !funcionariosAtivos.has(funcionarioId)) {
                        cursor = new Date(cursor.getTime() + 1800000);
                        continue;
                    }

                    // Aloca bloco
                    fimGlobal = new Date(fimTentativo);
                    horasRestantes -= horasAlocar;
                    cursor = new Date(fimTentativo);

                    // Pular almoço caso termine exatamente às 12:00
                    const horaDepois = cursor.getHours() + cursor.getMinutes() / 60;
                    if (horaDepois === HORA_ALMOCO_INICIO) {
                        cursor.setHours(HORA_ALMOCO_FIM, 30, 0, 0);
                    }
                    if (horaDepois >= HORA_FIM_DIA && horasRestantes > 0) {
                        avancarParaProximoDiaUtil(cursor);
                        diasPercorridos++;
                    }
                }

                if (horasRestantes <= 0 && fimGlobal <= dataFimOS) {
                    return { inicio: inicioGlobal, fim: fimGlobal };
                }
                return null;
            };

            // Processar cada processo
            let planejamentoOK = true;

            for (const proc of todosProcessosGlobal) {
                const limiteFuncionariosPorOS = osSelecionadasParaPlanejar.size <= 2 ? Infinity : 2;
                const slot = encontrarProximoSlot(proc.funcionario_id, proc.duracao_horas, proc.os_id, proc.os_data_inicio, proc.os_data_fim, limiteFuncionariosPorOS);
                
                if (!slot) {
                    alert(`❌ Não foi possível planejar o processo "${proc.nome_processo}" da peça "${proc.peca_nome}" (OS ${proc.os_codigo}).\n\nNão há tempo suficiente dentro do prazo da OS ou funcionário muito ocupado.`);
                    planejamentoOK = false;
                    break;
                }

                await axios.put(`/api/processos/${proc.id}`, {
                    data_inicio_real: slot.inicio.toISOString().slice(0, 16),
                    data_fim_real: slot.fim.toISOString().slice(0, 16)
                });

                const ocupacao = ocupacaoFuncionarios.get(proc.funcionario_id) || [];
                ocupacao.push({ ...slot, osId: proc.os_id });
                ocupacao.sort((a, b) => a.inicio.getTime() - b.inicio.getTime());
                ocupacaoFuncionarios.set(proc.funcionario_id, ocupacao);
            }

            if (planejamentoOK) {
                alert(`✅ PLANEJAMENTO CONCLUÍDO COM SUCESSO!\n\n${osSelecionadasParaPlanejar.size} OS(s) planejada(s) respeitando:\n- Prioridades (críticas primeiro)\n- Ordem dos processos\n- Máximo de 2 funcionários por OS simultaneamente\n- Disponibilidade dos funcionários\n- Horário de trabalho (07:30-18:00)\n- Horário de almoço (12:00-13:30)`);
                if (selectedPecaId) {
                    fetchProcessosDaPeca(selectedPecaId);
                }
                setOsSelecionadasParaPlanejar(new Set());
            }

        } catch (error) {
            console.error('Erro ao planejar OS:', error);
            alert('Erro ao planejar OS.');
        }
    };

    // --- RENDERIZAÇÃO (JSX) ---
    return (
        <div className="pagina_completa">
            {/* CABEÇALHO COM SELEÇÃO DE OS */}
            <div className="geral-os">
                <button className="btn-navegar-erp" onClick={() => window.location.href = '/ERP'} title="Ir para ERP">
                    📊 ERP
                </button>

                {/* Botões de Planejamento - Direita */}
                    <div className="botoes-planejamento">
                        <button className="btn-planejar-os" onClick={abrirModalPlanejamento} title="Planejar automaticamente">
                            🎯 PLANEJAR OS
                        </button>
                    {selectedOsId && osType === 'existente' && (
                        <button className="btn-limpar-planejamento" onClick={handleLimparPlanejamento} title="Limpar datas">
                            🗑️ LIMPAR
                        </button>
                    )}
                </div>



                {/* Toggle Switch Nova OS / OS Existente */}
                <div className="decidir-os">
                    <button
                        onClick={() => setOsType("nova")}
                        className={`btn-dcd-os ${osType === 'nova' ? 'active' : ''}`}
                    >
                        Nova OS
                    </button>
                    <button
                        onClick={() => setOsType("existente")}
                        className={`btn-dcd-os ${osType === 'existente' ? 'active' : ''}`}
                    >
                        OS Existente
                    </button>
                </div>

                {/* Inputs para Nova OS */}
                {osType === "nova" && (
                    <div className="nova_os_box">
                        <input
                            type="text"
                            className="btn-adicionar-os"
                            placeholder="Código da OS (apenas números)"
                            value={codigoNovaOsInput}
                            onChange={(e) => {
                                const apenasNumeros = e.target.value.replace(/[^0-9]/g, '');
                                setCodigoNovaOsInput(apenasNumeros);
                            }}
                            required
                        />
                        <input
                            type="text"
                            className="btn-adicionar-os"
                            placeholder="Descrição da OS (obrigatório)"
                            value={descricaoNovaOs}
                            onChange={(e) => setDescricaoNovaOs(e.target.value)}
                            required
                            style={{ width: '300px' }}
                        />
                        <button className="btn-adicionar-os" onClick={handleAddNovaOs}>
                            Adicionar OS
                        </button>
                    </div>
                )}

                {/* Selecionar OS Existente */}
                {osType === "existente" && (
                    <div className="nova_os_box">
                        {loading && <p style={{ color: 'white' }}>Carregando ordens...</p>}
                        {erro && <p style={{ color: '#e74c3c' }}>{erro}</p>}
                        {!loading && !erro && (
                            <>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                    <select
                                        className="btn-adicionar-os"
                                        value={selectedOsId}
                                        onChange={handleOsChange}
                                        style={{ width: '400px' }}
                                    >
                                        <option value="" disabled>Selecione a OS</option>
                                        {ordens.map((os) => (
                                            <option key={os.id} value={os.id}>
                                                {os.codigo_os} - {os.descricao}
                                            </option>
                                        ))}
                                    </select>
                                    {selectedOsId && (
                                        <button
                                            className="btn-apagar-os"
                                            onClick={() => {
                                                const os = ordens.find(o => o.id === Number(selectedOsId));
                                                if (os) handleApagarOS(os.id, os.codigo_os);
                                            }}
                                            title="Apagar OS"
                                        >
                                            ×
                                        </button>
                                    )}
                                </div>
                                {selectedOsId && (() => {
                                    const osAtual = ordens.find(o => o.id === Number(selectedOsId));
                                    if (!osAtual) return null;
                                    return (
                                        <>
                                            <div className="os-descricao-box">
                                                <strong>Descrição:</strong> {osAtual.descricao}
                                            </div>
                                            <div className="os-datas-box">
                                                <div className="os-datas-campos">
                                                    <div className="campo-data">
                                                        <label htmlFor="os-data-inicio">Data Início:</label>
                                                        <input
                                                            type="date"
                                                            id="os-data-inicio"
                                                            value={osDataInicio}
                                                            onChange={(e) => setOsDataInicio(e.target.value)}
                                                        />
                                                    </div>
                                                    <div className="campo-data">
                                                        <label htmlFor="os-data-fim">Data Fim:</label>
                                                        <input
                                                            type="date"
                                                            id="os-data-fim"
                                                            value={osDataFim}
                                                            onChange={(e) => setOsDataFim(e.target.value)}
                                                        />
                                                    </div>
                                                    <button className="btn-atualizar-datas" onClick={handleAtualizarDatasOS}>
                                                        OK
                                                    </button>
                                                </div>
                                            </div>
                                        </>
                                    );
                                })()}
                            </>
                        )}
                    </div>
                )}
            </div>

            {/* CORPO - PEÇAS E PROCESSOS */}
            <div className="geral-pecas-processos">
                {/* Adicionar Nova Peça */}
                <div className="adicionar-pecas">
                    <div className="add-nova-peca">
                        <input
                            type="text"
                            className="nome_peca"
                            placeholder="Nome da peça"
                            value={nomeNovaPeca}
                            onChange={(e) => setNomeNovaPeca(e.target.value)}
                        />
                        <button className="btn-adicionar-peca" onClick={handleAddPeca}>
                            Adicionar Peça
                        </button>
                    </div>
                </div>

                {/* Container de Peças e Processos */}
                <div className="corpo-pecas-processos">
                    {/* Listagem de Peças - Lado Esquerdo */}
                    <div className="listagem-pecas">
                        <h3>Peças</h3>
                        {loading && selectedOsId && <p className="mensagem-vazia">Carregando peças...</p>}
                        {!loading && pecas.length === 0 && selectedOsId && (
                            <p className="mensagem-vazia">Nenhuma peça encontrada para esta OS.</p>
                        )}
                        {!selectedOsId && <p className="mensagem-vazia">Selecione uma OS primeiro.</p>}
                        {pecas.map((peca) => (
                            <div
                                key={peca.id}
                                className={`item-peca ${selectedPecaId === peca.id ? 'active' : ''}`}
                                onClick={() => handleSelectPeca(peca.id)}
                            >
                                {peca.nome}
                            </div>
                        ))}
                        {selectedPecaId && (
                            <div className="acoes-peca">
                                <button className="btn-apagar" onClick={handleApagarPecaSelecionada}>
                                    Apagar Peça
                                </button>
                                <button className="btn-retirar" onClick={() => { setSelectedPecaId(""); setProcessos([]); }}>
                                    Retirar Seleção
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Container de Processos - Lado Direito (só aparece se peça selecionada) */}
                    {selectedPecaId && (
                        <div className="processos-container">
                            {/* Botões de Processos Predefinidos */}
                            <div className="processos-pecas">
                                <h3>Adicionar Processos Predefinidos</h3>
                                <div className="adicionar-pecas-btns">
                                    {MAQUINAS.map((m, idx) => (
                                        <button
                                            key={idx}
                                            className="btn-adicionar-maquina"
                                            onClick={() => handleAddProcesso(m)}
                                        >
                                            {m}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Input de Processo Customizado */}
                            <div className="adicionar-processo-customizado">
                                <input
                                    type="text"
                                    className="input-processo-custom"
                                    placeholder="Nome do processo customizado"
                                    value={processoCustom}
                                    onChange={(e) => setProcessoCustom(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleAddProcessoCustom();
                                    }}
                                />
                                <button className="btn-adicionar-custom" onClick={handleAddProcessoCustom}>
                                    Adicionar Processo
                                </button>
                            </div>

                            {/* Listagem de Processos */}
                            <div className="listagem-processos">
                                <h3>Processos da Peça</h3>
                                {processos.length === 0 && (
                                    <p className="mensagem-vazia">Nenhum processo adicionado a esta peça.</p>
                                )}
                                {processos.length > 0 && (
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Ordem</th>
                                                <th>Processo</th>
                                                <th>Prioridade</th>
                                                <th>Status</th>
                                                <th>Funcionário</th>
                                                <th>Início Real *</th>
                                                <th>Fim Real *</th>
                                                <th>Horas Úteis</th>
                                                <th>Ação</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {processos.map((processo, idx) => (
                                                <tr key={processo.id}>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                                                            <button
                                                                className="btn-ordem"
                                                                onClick={() => handleReordenarProcesso(processo.id, 'up')}
                                                                disabled={idx === 0}
                                                                title="Mover para cima"
                                                            >
                                                                ▲
                                                            </button>
                                                            <button
                                                                className="btn-ordem"
                                                                onClick={() => handleReordenarProcesso(processo.id, 'down')}
                                                                disabled={idx === processos.length - 1}
                                                                title="Mover para baixo"
                                                            >
                                                                ▼
                                                            </button>
                                                        </div>
                                                    </td>
                                                    <td>{processo.nome_processo}</td>
                                                    <td>
                                                        <select
                                                            id={`prioridade-${processo.id}`}
                                                            defaultValue={processo.prioridade || 'media'}
                                                            style={{ 
                                                                padding: '4px 8px',
                                                                borderRadius: '4px',
                                                                border: '1px solid #bdc3c7',
                                                                backgroundColor: (() => {
                                                                    switch(processo.prioridade) {
                                                                        case 'critica': return '#e74c3c';
                                                                        case 'alta': return '#e67e22';
                                                                        case 'media': return '#f39c12';
                                                                        case 'baixa': return '#95a5a6';
                                                                        default: return '#f39c12';
                                                                    }
                                                                })(),
                                                                color: 'white',
                                                                fontWeight: '600'
                                                            }}
                                                            onChange={() => handleSalvarPrioridade(processo.id)}
                                                        >
                                                            <option value="baixa">Baixa</option>
                                                            <option value="media">Média</option>
                                                            <option value="alta">Alta</option>
                                                            <option value="critica">Crítica</option>
                                                        </select>
                                                    </td>
                                                    <td>{processo.status}</td>
                                                    <td>
                                                        <select
                                                            id={`funcionario-${processo.id}`}
                                                            defaultValue={processo.funcionario_id || ''}
                                                        >
                                                            <option value="">Selecione...</option>
                                                            {funcionarios.map((func) => (
                                                                <option key={func.id} value={func.id}>
                                                                    {func.nome}
                                                                </option>
                                                            ))}
                                                        </select>
                                                    </td>
                                                    <td>
                                                        <input
                                                            type="datetime-local"
                                                            id={`inicio-${processo.id}`}
                                                            defaultValue={processo.data_inicio_real ? new Date(processo.data_inicio_real).toISOString().slice(0, 16) : ''}
                                                            required
                                                        />
                                                    </td>
                                                    <td>
                                                        <input
                                                            type="datetime-local"
                                                            id={`fim-${processo.id}`}
                                                            defaultValue={processo.data_fim_real ? new Date(processo.data_fim_real).toISOString().slice(0, 16) : ''}
                                                            required
                                                        />
                                                    </td>
                                                    <td>
                                                        <input
                                                            type="text"
                                                            id={`horas-${processo.id}`}
                                                            style={{ width: 80 }}
                                                            placeholder="4:30"
                                                            defaultValue={processo.duracao_horas ? (() => {
                                                                const horas = Math.floor(processo.duracao_horas);
                                                                const minutos = Math.round((processo.duracao_horas - horas) * 60);
                                                                return minutos > 0 ? `${horas}:${minutos.toString().padStart(2, '0')}` : `${horas}`;
                                                            })() : ''}
                                                            title="Use formato HH:MM (ex: 4:30) ou decimal (ex: 4.5)"
                                                        />
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: '6px' }}>
                                                            <button
                                                                className="btn-salvar"
                                                                onClick={() => handleSalvarDatas(processo.id)}
                                                            >
                                                                {processo.data_inicio_real || processo.data_fim_real ? 'Alterar' : 'Salvar'}
                                                            </button>
                                                            <button
                                                                className="btn-apagar-processo"
                                                                onClick={() => handleApagarProcesso(processo.id)}
                                                            >
                                                                Apagar
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Modal de Seleção de OS para Planejamento - FORA DO CONTAINER PRINCIPAL */}
            {modalPlanejamentoAberto && (
            <div className="modal-overlay-planejamento" onClick={() => setModalPlanejamentoAberto(false)}>
                <div className="modal-card-planejamento" onClick={(e) => e.stopPropagation()}>
                    <div className="modal-header-planejamento">
                        <h3>Selecione as OS para Planejar</h3>
                        <button className="modal-close" onClick={() => setModalPlanejamentoAberto(false)}>✕</button>
                    </div>
                    <div className="modal-body-planejamento">
                        {ordens.filter(o => o.status === 'ativa').length === 0 ? (
                            <p style={{ textAlign: 'center', color: '#7f8c8d', padding: '20px' }}>
                                Nenhuma OS ativa encontrada
                            </p>
                        ) : (
                            ordens.filter(o => o.status === 'ativa').map(os => (
                                <label key={os.id} className="os-checkbox-item">
                                    <input
                                        type="checkbox"
                                        checked={osSelecionadasParaPlanejar.has(os.id)}
                                        onChange={() => toggleOsParaPlanejar(os.id)}
                                    />
                                    <span className="os-info">
                                        <strong>{os.codigo_os}</strong> - {os.descricao || 'Sem descrição'}
                                        {os.data_inicio && os.data_fim && (
                                            <span className="os-datas">
                                                {new Date(os.data_inicio).toLocaleDateString('pt-BR')} até {new Date(os.data_fim).toLocaleDateString('pt-BR')}
                                            </span>
                                        )}
                                        {(!os.data_inicio || !os.data_fim) && (
                                            <span className="os-datas" style={{ color: '#e74c3c' }}>
                                                ⚠️ Sem datas definidas
                                            </span>
                                        )}
                                    </span>
                                </label>
                            ))
                        )}
                    </div>
                    <div className="modal-footer-planejamento">
                        <button className="btn-cancelar" onClick={() => setModalPlanejamentoAberto(false)}>Cancelar</button>
                        <button 
                            className="btn-confirmar-planejamento" 
                            onClick={handlePlanejarOS}
                            disabled={osSelecionadasParaPlanejar.size === 0}
                            style={osSelecionadasParaPlanejar.size === 0 ? { opacity: 0.5, cursor: 'not-allowed' } : {}}
                        >
                            Planejar {osSelecionadasParaPlanejar.size} OS(s)
                        </button>
                    </div>
                </div>
            </div>
            )}
        </div>
    );
}

export default ADD_OS;
