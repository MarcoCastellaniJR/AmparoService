"use client";
import React, { useEffect, useMemo, useState } from 'react';
import './page_design.scss';

interface OrdemServicoResumo {
    id: number;
    codigo_os: string;
    descricao: string;
    status: 'ativa' | 'inativa';
    data_inicio: string | null;
    data_fim: string | null;
}

interface ProcessoResumo {
    id: number;
    peca_id: number;
    nome_processo: string;
    duracao_horas: number | null;
}

const GERENCIA = () => {
    const today = new Date();
    const DEFAULT_MONTH_NAME = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'][today.getMonth()];
    const [ordensAtivas, setOrdensAtivas] = useState<OrdemServicoResumo[]>([]);
    const [osAberta, setOsAberta] = useState<number | null>(null);
    const [processosPorOS, setProcessosPorOS] = useState<Record<number, ProcessoResumo[]>>({});
    const [loading, setLoading] = useState<boolean>(false);
    const [erro, setErro] = useState<string | null>(null);
    // Filtro mensal sempre ativo
    const [mesSelecionadoNome, setMesSelecionadoNome] = useState<string>(DEFAULT_MONTH_NAME); // ex: Janeiro
    const [anoSelecionado, setAnoSelecionado] = useState<number>(today.getFullYear());
    const [osSelecionadasResumo, setOsSelecionadasResumo] = useState<Set<number>>(new Set());
    const [semanaSelecionada, setSemanaSelecionada] = useState<'COMPLETO' | 'SEMANA1' | 'SEMANA2' | 'SEMANA3' | 'SEMANA4' | 'SEMANA5'>('COMPLETO');
    const [seriesPorOS, setSeriesPorOS] = useState<Record<number, { day: number; hours: number }[]>>({});
    const [destacarOsId, setDestacarOsId] = useState<number | null>(null);
    const [gridStepHours, setGridStepHours] = useState<5 | 10>(5);
    const [modoGrafico, setModoGrafico] = useState<'HORAS_OS' | 'PROGRESSO_OS'>('HORAS_OS');
    // Drilldown state
    const [drillTipo, setDrillTipo] = useState<'funcionarios'>('funcionarios');
    const [drillDisponiveis, setDrillDisponiveis] = useState<{id:number; nome:string}[]>([]);
    const [drillSelecionados, setDrillSelecionados] = useState<Set<number>>(new Set());
    const [drillSeries, setDrillSeries] = useState<Record<number, { day:number; hours:number }[]>>({});

    const MESES_NOMES = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];

    const carregarOrdens = async () => {
        setLoading(true);
        setErro(null);
        try {
            const res = await fetch('/api/ordens-servico');
            if (!res.ok) throw new Error('Falha ao carregar OS');
            const todas: OrdemServicoResumo[] = await res.json();
            let ativas = (todas || []).filter(o => o.status === 'ativa');
            // Filtro mensal: incluir OS que tenham qualquer sobreposição com o mês selecionado
            if (mesSelecionadoNome) {
                const mesIndex = MESES_NOMES.indexOf(mesSelecionadoNome);
                const ano = anoSelecionado;
                const inicioMes = new Date(ano, mesIndex, 1, 0, 0, 0);
                const fimMes = new Date(ano, mesIndex + 1, 0, 23, 59, 59);
                ativas = ativas.filter(o => {
                    const inicioOS = o.data_inicio ? new Date(o.data_inicio) : null;
                    const fimOS = o.data_fim ? new Date(o.data_fim) : null;
                    // Se não há datas, mantenha por segurança
                    if (!inicioOS && !fimOS) return true;
                    const ini = inicioOS || new Date(0); // muito antigo
                    const fim = fimOS || new Date(8640000000000000); // muito futuro
                    // Há sobreposição se ini <= fimMes e fim >= inicioMes
                    return ini <= fimMes && fim >= inicioMes;
                });
            }
            setOrdensAtivas(ativas);
        } catch (e: any) {
            setErro(e.message || 'Erro ao carregar OS');
        } finally {
            setLoading(false);
        }
    };

    // Helpers para período selecionado
    const weekBounds = (sem: typeof semanaSelecionada, fimMes: Date) => {
        if (sem === 'COMPLETO') return { ini: 1, fim: fimMes.getDate() };
        const map: Record<string,[number,number]> = {
            'SEMANA1':[1,7], 'SEMANA2':[8,14], 'SEMANA3':[15,21], 'SEMANA4':[22,28], 'SEMANA5':[29,fimMes.getDate()]
        };
        const [i,f] = map[sem];
        return { ini: i, fim: Math.min(f, fimMes.getDate()) };
    };
    const fmtDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;

    // Derivado: IDs selecionados (evita dependência direta em Set)
    const selIds = useMemo(() => Array.from(osSelecionadasResumo), [osSelecionadasResumo]);

    const carregarProcessosDaOS = async (osId: number) => {
        try {
            // 1) buscar peças da OS
            const resPecas = await fetch(`/api/pecas?osId=${osId}`);
            if (!resPecas.ok) throw new Error('Falha ao carregar peças');
            const pecas = await resPecas.json();

            // 2) para cada peça, buscar processos e acumular
            const todosProc: ProcessoResumo[] = [];
            for (const p of pecas) {
                const resProc = await fetch(`/api/processos?pecaId=${p.id}`);
                if (!resProc.ok) continue;
                const procList: any[] = await resProc.json();
                // Mapear somente campos necessários e evitar valores inválidos
                procList.forEach(pr => todosProc.push({
                    id: pr.id,
                    peca_id: pr.peca_id,
                    nome_processo: pr.nome_processo || pr.nome || 'Processo',
                    duracao_horas: typeof pr.duracao_horas === 'number' ? pr.duracao_horas : (pr.duracao_horas ? Number(pr.duracao_horas) : 0)
                }));
            }
            setProcessosPorOS(prev => ({ ...prev, [osId]: todosProc }));
        } catch (e) {
            console.error('Erro ao carregar processos da OS', osId, e);
        }
    };

    useEffect(() => { carregarOrdens(); }, []);

    const toggleOS = (osId: number) => {
        const nova = osAberta === osId ? null : osId;
        setOsAberta(nova);
        if (nova) carregarProcessosDaOS(nova);
    };

    const toggleSelecionadaResumo = (osId: number) => {
        const novo = new Set(osSelecionadasResumo);
        if (novo.has(osId)) novo.delete(osId); else novo.add(osId);
        setOsSelecionadasResumo(novo);
    };

    const somarHorasOS = (osId: number): number => {
        const lista = processosPorOS[osId] || [];
        return lista.reduce((acc, p) => acc + (p.duracao_horas || 0), 0);
    };

    // KPI de visualização: apenas total de horas das OS visíveis (sem financeiro)
    const [totalHorasKPI, setTotalHorasKPI] = useState<number>(0);
    useEffect(() => {
        let total = 0;
        for (const os of ordensAtivas) total += somarHorasOS(os.id);
        setTotalHorasKPI(total);
    }, [ordensAtivas, processosPorOS]);

    // Linha: agrega horas por dia do mês por OS
    useEffect(() => {
        const run = async () => {
            if (!mesSelecionadoNome) { setSeriesPorOS({}); return; }
            if (selIds.length === 0) { setSeriesPorOS({}); return; }
            const mesIndex = MESES_NOMES.indexOf(mesSelecionadoNome);
            const ano = anoSelecionado;
            const inicioMes = new Date(ano, mesIndex, 1);
            const fimMes = new Date(ano, mesIndex + 1, 0);
            const wb = weekBounds(semanaSelecionada, fimMes);
            const inicio = new Date(ano, mesIndex, wb.ini);
            const fim = new Date(ano, mesIndex, wb.fim, 23, 59, 59);
            try {
                const res = await fetch(`/api/erp/alocacoes?dataInicio=${fmtDate(inicio)}&dataFim=${fmtDate(fim)}`);
                if (!res.ok) throw new Error('Falha ao carregar alocações');
                const rows: any[] = await res.json();
                const base = rows.filter(r => selIds.includes(Number(r.os_id)));
                const daysInRange = (fim.getTime()-inicio.getTime())/(1000*60*60*24) + 1;
                const totalDays = Math.max(1, Math.round(daysInRange));
                const porOS: Record<number, number[]> = {};
                for (const r of base) {
                    const osId = Number(r.os_id);
                    if (!porOS[osId]) porOS[osId] = Array(totalDays).fill(0);
                    const start = new Date(r.data_inicio_real);
                    const end = new Date(r.data_fim_real);
                    const s = start < inicio ? inicio : start;
                    const e = end > fim ? fim : end;
                    let cur = new Date(s);
                    while (cur <= e) {
                        const dayIdx = Math.round((new Date(cur.getFullYear(), cur.getMonth(), cur.getDate()).getTime() - new Date(ano, mesIndex, wb.ini).getTime())/(1000*60*60*24));
                        const dayStart = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), 0, 0, 0);
                        const dayEnd = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), 23, 59, 59);
                        const overlapStart = s > dayStart ? s : dayStart;
                        const overlapEnd = e < dayEnd ? e : dayEnd;
                        const ms = overlapEnd.getTime() - overlapStart.getTime();
                        const hours = ms > 0 ? ms / (1000 * 60 * 60) : 0;
                        porOS[osId][dayIdx] += hours;
                        cur = new Date(dayEnd.getTime() + 1000);
                    }
                }
                const ser: Record<number, { day: number; hours: number }[]> = {};
                Object.keys(porOS).forEach(k => {
                    const id = Number(k);
                    ser[id] = porOS[id].map((h, i) => ({ day: wb.ini + i, hours: h }));
                });
                setSeriesPorOS(ser);
            } catch (e) {
                console.error('Erro heatmap:', e);
                setSeriesPorOS({});
            }
        };
        run();
    }, [mesSelecionadoNome, anoSelecionado, semanaSelecionada, selIds]);
    const coresOS = (ids: number[]) => {
        const palette = ['#e74c3c','#3498db','#2ecc71','#9b59b6','#f1c40f','#1abc9c','#e67e22','#34495e','#d35400','#7f8c8d'];
        const map: Record<number,string> = {};
        ids.forEach((id, i) => { map[id] = palette[i % palette.length]; });
        return map;
    };
    // Progresso OS: quantidade e situação dos processos por OS no período/semana
    const [progressoPorOS, setProgressoPorOS] = useState<Record<number, { total: number; status: Record<string, number> }>>({});
    useEffect(() => {
        const run = async () => {
            if (!mesSelecionadoNome) { setProgressoPorOS({}); return; }
            if (selIds.length === 0) { setProgressoPorOS({}); return; }
            const mesIndex = MESES_NOMES.indexOf(mesSelecionadoNome);
            const ano = anoSelecionado;
            const fimMes = new Date(ano, mesIndex + 1, 0);
            const wb = weekBounds(semanaSelecionada, fimMes);
            const inicio = new Date(ano, mesIndex, wb.ini);
            const fim = new Date(ano, mesIndex, wb.fim, 23, 59, 59);
            try {
                const res = await fetch(`/api/erp/alocacoes?dataInicio=${fmtDate(inicio)}&dataFim=${fmtDate(fim)}`);
                if (!res.ok) throw new Error('Falha ao carregar alocações');
                const rows: any[] = await res.json();
                const base = rows.filter(r=> selIds.includes(Number(r.os_id)));
                const acc: Record<number, { total: number; status: Record<string, number> }> = {};
                for (const r of base) {
                    const id = Number(r.os_id); const st = r.processo_status || 'desconhecido';
                    if (!acc[id]) acc[id] = { total: 0, status: {} };
                    acc[id].total += 1;
                    acc[id].status[st] = (acc[id].status[st] || 0) + 1;
                }
                setProgressoPorOS(acc);
            } catch (e) {
                console.error('Erro progresso OS:', e);
                setProgressoPorOS({});
            }
        };
        run();
    }, [mesSelecionadoNome, anoSelecionado, semanaSelecionada, selIds]);

    const ProgressoChart: React.FC<{ data: Record<number, { total: number; status: Record<string, number> }>; ordens: OrdemServicoResumo[] }> = ({ data, ordens }) => {
        const ids = Object.keys(data).map(Number).sort((a,b)=>a-b);
        const colorMap = coresOS(ids);
        const statusColors: Record<string,string> = { concluido: '#2980b9', produzindo: '#2ecc71', em_progresso: '#e67e22', atrasado: '#e74c3c', planejado: '#f1c40f', desconhecido: '#7f8c8d' };
        return (
            <div className="progresso-wrap">
                {ids.length === 0 && <p>Nenhum dado para o período/seleção atual.</p>}
                {ids.map(id => {
                    const os = ordens.find(o=>o.id===id);
                    const label = os ? `${os.codigo_os} ${os.descricao ? '– '+os.descricao : ''}` : `OS ${id}`;
                    const st = data[id].status;
                    const total = data[id].total;
                    return (
                        <div key={id} className="progresso-item">
                            <div className="progresso-header">
                                <span className="legend-dot" style={{ background: colorMap[id] }} />
                                <strong>{label}</strong>
                                <span className="progresso-total">{total} processos</span>
                            </div>
                            <div className="progresso-statuses">
                                {Object.keys(st).map(k => (
                                    <span key={k} className="status-pill" style={{ background: statusColors[k] || '#bdc3c7' }}>{k}: {st[k]}</span>
                                ))}
                            </div>
                        </div>
                    );
                })}
            </div>
        );
    };

    // Carregar opções para Drilldown
    useEffect(() => {
        const load = async () => {
            try {
                const res = await fetch('/api/funcionarios');
                if (!res.ok) throw new Error('Falha ao carregar funcionários');
                const rows = await res.json();
                setDrillDisponiveis(rows.map((r:any)=>({id:Number(r.id), nome:r.nome})));
            } catch (e) {
                console.error('Erro drilldown lista:', e);
                setDrillDisponiveis([]);
            }
        };
        load();
        setDrillSelecionados(new Set());
        setDrillSeries({});
    }, [drillTipo]);

    // Agregar séries para Drilldown por dia
    useEffect(() => {
        const run = async () => {
            if (!mesSelecionadoNome || drillSelecionados.size===0) { setDrillSeries({}); return; }
            const mesIndex = MESES_NOMES.indexOf(mesSelecionadoNome);
            const ano = anoSelecionado;
            const inicioMes = new Date(ano, mesIndex, 1);
            const fimMes = new Date(ano, mesIndex + 1, 0);
            const weekBounds = (sem: typeof semanaSelecionada) => {
                if (sem === 'COMPLETO') return { ini: 1, fim: fimMes.getDate() };
                const map: Record<string,[number,number]> = {
                    'SEMANA1':[1,7], 'SEMANA2':[8,14], 'SEMANA3':[15,21], 'SEMANA4':[22,28], 'SEMANA5':[29,fimMes.getDate()]
                };
                const [i,f] = map[sem];
                return { ini: i, fim: Math.min(f, fimMes.getDate()) };
            };
            const wb = weekBounds(semanaSelecionada);
            const inicio = new Date(ano, mesIndex, wb.ini);
            const fim = new Date(ano, mesIndex, wb.fim, 23, 59, 59);
            const fmt = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
            try {
                const res = await fetch(`/api/erp/alocacoes?dataInicio=${fmt(inicio)}&dataFim=${fmt(fim)}`);
                if (!res.ok) throw new Error('Falha ao carregar alocações');
                const rows: any[] = await res.json();
                // opcionalmente filtrar por OS selecionadas
                const selOS = Array.from(osSelecionadasResumo);
                const base = selOS.length>0 ? rows.filter(r=> selOS.includes(Number(r.os_id))) : rows;
                const daysInRange = (fim.getTime()-inicio.getTime())/(1000*60*60*24) + 1;
                const totalDays = Math.max(1, Math.round(daysInRange));
                const porEntidade: Record<number, number[]> = {};
                for (const r of base) {
                    const entidadeId = Number(r.funcionario_id);
                    let chave: number | null = null;
                    if (entidadeId) {
                        if (drillSelecionados.has(entidadeId)) chave = entidadeId;
                    }
                    if (chave===null) continue;
                    if (!porEntidade[chave]) porEntidade[chave] = Array(totalDays).fill(0);
                    const start = new Date(r.data_inicio_real);
                    const end = new Date(r.data_fim_real);
                    const s = start < inicio ? inicio : start;
                    const e = end > fim ? fim : end;
                    let cur = new Date(s);
                    while (cur <= e) {
                        const dayIdx = Math.round((new Date(cur.getFullYear(), cur.getMonth(), cur.getDate()).getTime() - new Date(ano, mesIndex, wb.ini).getTime())/(1000*60*60*24));
                        const dayStart = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), 0, 0, 0);
                        const dayEnd = new Date(cur.getFullYear(), cur.getMonth(), cur.getDate(), 23, 59, 59);
                        const overlapStart = s > dayStart ? s : dayStart;
                        const overlapEnd = e < dayEnd ? e : dayEnd;
                        const ms = overlapEnd.getTime() - overlapStart.getTime();
                        const hours = ms > 0 ? ms / (1000 * 60 * 60) : 0;
                        porEntidade[chave][dayIdx] += hours;
                        cur = new Date(dayEnd.getTime() + 1000);
                    }
                }
                const ser: Record<number, { day:number; hours:number }[]> = {};
                Object.keys(porEntidade).forEach(k=>{
                    const id = Number(k);
                    ser[id] = porEntidade[id].map((h,i)=>({day: wb.ini + i, hours:h}));
                });
                setDrillSeries(ser);
            } catch (e) {
                console.error('Erro drilldown series:', e);
                setDrillSeries({});
            }
        };
        run();
    }, [mesSelecionadoNome, anoSelecionado, osSelecionadasResumo, drillSelecionados, drillTipo, drillDisponiveis]);

    const toggleDrillSelecionado = (id:number) => {
        const novo = new Set(drillSelecionados);
        if (novo.has(id)) novo.delete(id); else novo.add(id);
        setDrillSelecionados(novo);
    };

    const LineChart: React.FC<{ series: Record<number, { day: number; hours: number }[]>; labels: Record<number, string>; destacarId: number | null; onDestacar: (id: number | null) => void }> = ({ series, labels, destacarId, onDestacar }) => {
        const width = 760; const height = 280; const padding = 36;
        const ids = Object.keys(series).map(Number).sort((a,b)=>a-b);
        const maxHours = Math.max(0, ...ids.flatMap(id => series[id].map(d => d.hours)));
        const days = ids.length ? series[ids[0]].length : 0;
        const scaleX = (i: number) => padding + i * ((width - padding * 2) / Math.max(1, days - 1));
        const snappedMax = Math.max(gridStepHours, Math.ceil((maxHours || 0) / gridStepHours) * gridStepHours);
        const scaleY = (h: number) => height - padding - (height - padding * 2) * (h / (snappedMax || 1));
        const colorMap = coresOS(ids);
        const opacityFor = (id: number) => destacarId && destacarId !== id ? 0.5 : 1.0;
        const gridStep = gridStepHours; // user-selectable grid lines (5 or 10)
        const gridMax = snappedMax;
        return (
            <div className="linechart-wrap">
                <svg width={width} height={height}>
                    <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#666" />
                    <line x1={padding} y1={padding} x2={padding} y2={height - padding} stroke="#666" />
                    {/* horizontal grid lines every 2h */}
                    {Array.from({length: gridMax / gridStep + 1}).map((_, idx) => {
                        const hVal = idx * gridStep;
                        const y = scaleY(hVal);
                        return (
                            <g key={idx}>
                                <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#bbb" strokeDasharray="4 4" />
                                <text x={padding - 8} y={y + 3} fontSize="10" textAnchor="end" fill="#555">{hVal}h</text>
                            </g>
                        );
                    })}
                    {/* X ticks */}
                    {Array.from({length: days}).map((_, i) => (
                        (i % 2 === 0) ? <text key={i} x={scaleX(i)} y={height - padding + 14} fontSize="10" textAnchor="middle" fill="#444">{i+1}</text> : null
                    ))}
                    {/* Lines and points */}
                    {ids.map(id => {
                        const pts = series[id].map((d, i) => `${scaleX(i)},${scaleY(d.hours)}`).join(' ');
                        return (
                            <g key={id}>
                                <polyline points={pts} fill="none" stroke={colorMap[id]} strokeWidth={destacarId===id?3:2} opacity={opacityFor(id)} />
                                {series[id].map((d,i)=>(
                                    <circle key={i} cx={scaleX(i)} cy={scaleY(d.hours)} r={destacarId===id?3.6:3} fill={colorMap[id]} opacity={opacityFor(id)}>
                                        <title>{`OS ${id} - Dia ${d.day}: ${d.hours.toFixed(2)} h`}</title>
                                    </circle>
                                ))}
                            </g>
                        );
                    })}
                    <text x={padding} y={padding - 12} fontSize="11" fill="#333">Horas</text>
                    <text x={width - padding} y={height - padding + 26} fontSize="11" fill="#333" textAnchor="end">Dias do mês</text>
                </svg>
                <div className="linechart-controls">
                    <button className={`grid-btn ${gridStepHours===5?'active':''}`} onClick={() => setGridStepHours(5)}>5/10</button>
                    <button className={`grid-btn ${gridStepHours===10?'active':''}`} onClick={() => setGridStepHours(10)}>10/10</button>
                </div>
                <div className="linechart-legend">
                    {ids.map(id => (
                        <button key={id} className={`legend-item ${destacarId===id?'active':''}`} style={{ borderColor: colorMap[id] }} onClick={() => onDestacar(destacarId===id?null:id)}>
                            <span className="legend-dot" style={{ background: colorMap[id] }} />
                            <span>{labels[id] || `Item ${id}`}</span>
                        </button>
                    ))}
                    {ids.length>0 && (
                        <button className="legend-item reset" onClick={() => onDestacar(null)}>Reset</button>
                    )}
                </div>
            </div>
        );
    };

    return (
        <div className="ger-page ger-theme">
            <div className="ger-layout">
                {/* Filtro mensal (padrão) */}
                <div className="ger-filtros">
                    <div className="ger-filtro-mensal">
                            <div className="ger-meses-select">
                                <label>Mês</label>
                                <select value={mesSelecionadoNome} onChange={(e)=>setMesSelecionadoNome(e.target.value)}>
                                    <option value="">Selecione…</option>
                                    {MESES_NOMES.map((nome) => (
                                        <option key={nome} value={nome}>{nome}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="ger-ano-input">
                                <label>Ano</label>
                                <input type="number" value={anoSelecionado} onChange={(e) => setAnoSelecionado(Number(e.target.value))} />
                            </div>
                            <button className="ger-refresh" onClick={carregarOrdens}>Aplicar</button>
                            <div className="ger-semanas-select">
                                <label>Período</label>
                                <select value={semanaSelecionada} onChange={(e)=>setSemanaSelecionada(e.target.value as any)}>
                                    {['COMPLETO','SEMANA1','SEMANA2','SEMANA3','SEMANA4','SEMANA5'].map((sem) => (
                                        <option key={sem} value={sem}>{sem}</option>
                                    ))}
                                </select>
                            </div>
                    </div>
                </div>

                {/* Painel esquerdo: OS ativas */}
                <aside className="ger-left">
                    <div className="ger-left-header">
                        <h2>Ordens Ativas</h2>
                        {loading && <span className="ger-status">Carregando...</span>}
                        {erro && <span className="ger-error">{erro}</span>}
                    </div>
                    <div className="ger-os-list">
                        {ordensAtivas.length === 0 && !loading && (
                            <div className="ger-empty">Nenhuma OS ativa encontrada</div>
                        )}
                        {ordensAtivas.map(os => (
                            <div key={os.id} className="ger-os-grupo">
                                <button className={`ger-os-header ${osAberta === os.id ? 'aberta' : ''}`} onClick={() => toggleOS(os.id)}>
                                    <span className="arrow">{osAberta === os.id ? '▼' : '▶'}</span>
                                    <strong>{os.codigo_os}</strong>
                                    <span className="ger-os-select">
                                        <input
                                            type="checkbox"
                                            checked={osSelecionadasResumo.has(os.id)}
                                            onChange={(e) => { e.stopPropagation(); toggleSelecionadaResumo(os.id); }}
                                            title="Incluir esta OS nos resumos"
                                        />
                                    </span>
                                </button>
                                {osAberta === os.id && (
                                    <div className="ger-os-detalhes">
                                        <div className="ger-os-campo">
                                            <span>Início:</span>
                                            <strong>{os.data_inicio ? new Date(os.data_inicio).toLocaleDateString('pt-BR') : '—'}</strong>
                                        </div>
                                        <div className="ger-os-campo">
                                            <span>Fim:</span>
                                            <strong>{os.data_fim ? new Date(os.data_fim).toLocaleDateString('pt-BR') : '—'}</strong>
                                        </div>
                                        <div className="ger-os-campo">
                                            <span>Total horas dos processos:</span>
                                            <strong>{somarHorasOS(os.id).toFixed(2)} h</strong>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </aside>

                {/* Painel direito: visualização */}
                <section className="ger-right">
                    <div className="ger-right-sections">
                        <div className="ger-card">
                            <div className="chart-tabs">
                                <button className={`tab-btn ${modoGrafico==='HORAS_OS'?'active':''}`} onClick={()=>setModoGrafico('HORAS_OS')}>HORAS OS</button>
                                <button className={`tab-btn ${modoGrafico==='PROGRESSO_OS'?'active':''}`} onClick={()=>setModoGrafico('PROGRESSO_OS')}>PROGRESSO OS</button>
                            </div>
                            {modoGrafico==='HORAS_OS' && (
                                <>
                                    {Object.keys(seriesPorOS).length > 0 ? (
                                        <LineChart 
                                            series={seriesPorOS} 
                                            labels={Object.fromEntries(
                                                Object.keys(seriesPorOS).map(k => {
                                                    const id = Number(k);
                                                    const os = ordensAtivas.find(o => o.id === id);
                                                    const nome = os ? `${os.codigo_os} ${os.descricao ? '– '+os.descricao : ''}` : `OS ${id}`;
                                                    return [id, nome];
                                                })
                                            )}
                                            destacarId={destacarOsId}
                                            onDestacar={setDestacarOsId}
                                        />
                                    ) : (
                                        <p>Nenhum dado para o período/seleção atual.</p>
                                    )}
                                </>
                            )}
                            {modoGrafico==='PROGRESSO_OS' && (
                                <ProgressoChart data={progressoPorOS} ordens={ordensAtivas} />
                            )}
                        </div>
                        <div className="ger-card">
                            <h3>Drilldown dinâmico</h3>
                            <div className="drill-top-controls">
                                <label><input type="radio" name="drill" value="funcionarios" checked={true} readOnly /> Funcionários</label>
                            </div>
                            <div className="drill-layout">
                                <aside className="drill-left">
                                    <h4>Selecionar</h4>
                                    <div className="drill-list">
                                        {drillDisponiveis.map(item => (
                                            <label key={item.id} className={`drill-item ${drillSelecionados.has(item.id)?'sel':''}`}>
                                                <input type="checkbox" checked={drillSelecionados.has(item.id)} onChange={()=>toggleDrillSelecionado(item.id)} /> {item.nome}
                                            </label>
                                        ))}
                                        {drillDisponiveis.length===0 && <div className="drill-empty">Nenhum item</div>}
                                    </div>
                                </aside>
                                <section className="drill-chart">
                                    {Object.keys(drillSeries).length>0 && (
                                        <LineChart 
                                            series={drillSeries} 
                                            labels={Object.fromEntries(
                                                Object.keys(drillSeries).map(k => {
                                                    const id = Number(k);
                                                    const item = drillDisponiveis.find(d => d.id === id);
                                                    return [id, item ? item.nome : `Funcionário ${id}`];
                                                })
                                            )}
                                            destacarId={destacarOsId} 
                                            onDestacar={setDestacarOsId} 
                                        />
                                    )}
                                    {Object.keys(drillSeries).length===0 && (
                                        <p>Nenhum dado para a seleção atual.</p>
                                    )}
                                </section>
                            </div>
                        </div>
                        {/* KPIs removidos conforme solicitado */}
                    </div>
                </section>
            </div>
        </div>
    );
};

export default GERENCIA;