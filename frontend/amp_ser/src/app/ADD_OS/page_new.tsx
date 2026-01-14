"use client";
import React, { useState, useEffect } from "react";
import axios from 'axios';
import './add_os_new.scss';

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
    const [pedidoItens, setPedidoItens] = useState<any[]>([]);
    const [selectedPedidoItemId, setSelectedPedidoItemId] = useState<number | string>("");
    const [processos, setProcessos] = useState<Processo[]>([]);
    const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
    const [processoCustom, setProcessoCustom] = useState('');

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

    const fetchPedidoItensDaOs = async (osId: number | string) => {
        if (!osId) return;
        setLoading(true);
        try {
            const response = await axios.get(`/api/pedidos-compra/items?osId=${osId}`);
            setPedidoItens(response.data || []);
        } catch (err) {
            console.error(`Erro ao buscar itens de pedido da OS ${osId}:`, err);
            setPedidoItens([]);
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

    const handleSalvarDatas = async (idProcesso: number) => {
        const inputInicio = document.getElementById(`inicio-${idProcesso}`) as HTMLInputElement | null;
        const inputFim = document.getElementById(`fim-${idProcesso}`) as HTMLInputElement | null;
        const selectFuncionario = document.getElementById(`funcionario-${idProcesso}`) as HTMLSelectElement | null;

        const dataInicioValue = inputInicio?.value ?? '';
        const dataFimValue = inputFim?.value ?? '';
        const funcionarioId = selectFuncionario?.value ?? '';

        if (!dataInicioValue || !dataFimValue) {
            alert("As datas de início e fim são obrigatórias.");
            return;
        }

        const dataInicio = new Date(dataInicioValue);
        const dataFim = new Date(dataFimValue);

        if (dataFim <= dataInicio) {
            alert("A data/hora de fim deve ser posterior à data/hora de início.");
            return;
        }

        try {
            const res = await fetch(`/api/processos/${idProcesso}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    data_inicio_real: dataInicioValue,
                    data_fim_real: dataFimValue,
                    funcionario_id: funcionarioId || null,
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
                nomePeca: nomeNovaPeca,
                pedidoItemId: selectedPedidoItemId || null
            });
            alert(`Peça "${nomeNovaPeca}" adicionada com sucesso!`);
            setNomeNovaPeca('');
            setSelectedPedidoItemId('');
            fetchPecasDaOs(selectedOsId);
            fetchPedidoItensDaOs(selectedOsId);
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
            await axios.post('/api/ordens-servico', {
                codigoOs: codigoFinal,
                descricao: descricaoNovaOs
            });
            alert(`OS "${codigoFinal}" criada com sucesso!`);
            setCodigoNovaOsInput('');
            setDescricaoNovaOs('');
            fetchOrdensDeServico();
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

    const handleOsChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
        const newOsId = event.target.value;
        setSelectedOsId(newOsId);
        setPecas([]);
        setSelectedPecaId("");
        setProcessos([]);
        if (newOsId) {
            fetchPecasDaOs(newOsId);
            fetchPedidoItensDaOs(newOsId);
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

    // --- RENDERIZAÇÃO (JSX) ---
    return (
        <div className="pagina_completa">
            {/* CABEÇALHO COM SELEÇÃO DE OS */}
            <div className="geral-os">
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
                                {selectedOsId && ordens.find(o => o.id === Number(selectedOsId)) && (
                                    <div className="os-descricao-box">
                                        <strong>Descrição:</strong> {ordens.find(o => o.id === Number(selectedOsId))?.descricao}
                                    </div>
                                )}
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
                        <select
                            className="select-pedido-item"
                            value={selectedPedidoItemId}
                            onChange={(e) => setSelectedPedidoItemId(e.target.value)}
                        >
                            <option value="">Selecionar item de pedido (opcional)</option>
                            {pedidoItens.map((item: any) => (
                                <option key={item.id} value={item.id}>
                                    {item.nome || item.descricao} - {item.status}
                                </option>
                            ))}
                        </select>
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
                                                <th>Processo</th>
                                                <th>Status</th>
                                                <th>Funcionário</th>
                                                <th>Início Real *</th>
                                                <th>Fim Real *</th>
                                                <th>Ação</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {processos.map((processo) => (
                                                <tr key={processo.id}>
                                                    <td>{processo.nome_processo}</td>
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
        </div>
    );
}

export default ADD_OS;
