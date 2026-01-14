"use client";
import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import './page_design.scss';

interface AdminMetaMensal { metaFaturamento: number }
interface AdminOSFinanceiro { previsto: number; gasto: number; observacoes?: string }

const MESES = ['01','02','03','04','05','06','07','08','09','10','11','12'];
const SEMANAS = [1,2,3,4,5];

const GER_FIN = () => {
  const router = useRouter();
  const [modo, setModo] = useState<'visualizacao'|'cadastro'>('visualizacao');
  const [mes, setMes] = useState<string>(''); // MM selecionado para visualização/cadastro
  const [ano, setAno] = useState<number>(new Date().getFullYear());
  // Dados OS para cadastro
  const [osLista, setOsLista] = useState<{id:number; codigo_os:string; descricao:string}[]>([]);
  const [osSelecionada, setOsSelecionada] = useState<number | null>(null);
  const [previstoInput, setPrevistoInput] = useState<number>(0);
  const [gastoInput, setGastoInput] = useState<number>(0);
  const [lucroInput, setLucroInput] = useState<number>(0);
  const [percentMetaInput, setPercentMetaInput] = useState<number>(0);
  const [metaMensalInput, setMetaMensalInput] = useState<number>(0);
  const [editingMeta, setEditingMeta] = useState<boolean>(false);
  const [mesEntradaMeta, setMesEntradaMeta] = useState<string>(''); // MM
  const [anoEntradaMeta, setAnoEntradaMeta] = useState<number>(new Date().getFullYear());
  const [salvando, setSalvando] = useState<boolean>(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [metaMensal, setMetaMensal] = useState<number>(0);
  const [resumoPrevisto, setResumoPrevisto] = useState<number>(0);
  const [resumoGasto, setResumoGasto] = useState<number>(0);
  // Dados anuais para o gráfico comparativo
  const [dadosAnuais, setDadosAnuais] = useState<{mes:string; meta:number; realizado:number; percentual:number}[]>([]);

  const carregarDadosAnuais = async () => {
    try {
      // Carregar dados de todos os 12 meses do ano para o gráfico
      const promises = MESES.map(async (m) => {
        const mesParam = `${ano}-${m}`;
        const res = await fetch(`/api/ger/admin-fields?mes=${mesParam}`);
        if (!res.ok) return { mes: m, meta: 0, realizado: 0, percentual: 0 };
        const data = await res.json();
        const meta = Number(data?.metaMensal?.[mesParam]?.metaFaturamento || 0);
        // Somar previsto de todas as OS que têm mes_entrada_meta igual a mesParam
        let realizado = 0;
        const fin = data?.osFinanceiro || {};
        Object.values(fin).forEach((v: any) => {
          if (v?.mesEntradaMeta === mesParam) {
            realizado += Number(v?.previsto || 0);
          }
        });
        const percentual = meta > 0 ? (realizado / meta) * 100 : 0;
        return { mes: m, meta, realizado, percentual };
      });
      const resultados = await Promise.all(promises);
      setDadosAnuais(resultados);
    } catch (e) {
      console.error('Erro ao carregar dados anuais', e);
    }
  };

  const carregarDados = async () => {
    try {
      if (modo === 'visualizacao' && mes) {
        const mesParam = `${ano}-${mes}`;
        const res = await fetch(`/api/ger/admin-fields?mes=${mesParam}`);
        if (res.ok) {
          const data = await res.json();
          const meta = data?.metaMensal?.[mesParam]?.metaFaturamento || 0;
          setMetaMensal(Number(meta));
          // Somatório previsto/gasto de todas as OS cadastradas
          let prev = 0, gast = 0;
          const fin = data?.osFinanceiro || {};
          Object.values(fin).forEach((v: any) => {
            prev += Number(v?.previsto || 0);
            gast += Number(v?.gasto || 0);
          });
          setResumoPrevisto(prev);
          setResumoGasto(gast);
        }
      }
      if (modo === 'cadastro' && mes) {
        // Carregar dados para pré-preencher meta mensal e possíveis valores da OS selecionada
        const mesParam = `${ano}-${mes}`;
        const res = await fetch(`/api/ger/admin-fields?mes=${mesParam}`);
        if (res.ok) {
          const data = await res.json();
          const meta = data?.metaMensal?.[mesParam]?.metaFaturamento || 0;
            setMetaMensalInput(Number(meta));
          // Se já existe registro da OS selecionada, preencher; senão, limpar campos
          if (osSelecionada) {
            const fin = data?.osFinanceiro?.[osSelecionada];
            if (fin) {
              setPrevistoInput(Number(fin.previsto || 0));
              setGastoInput(Number(fin.gasto || 0));
              setLucroInput(typeof fin.lucro === 'number' ? fin.lucro : Number(fin.previsto || 0) - Number(fin.gasto || 0));
              // percentMeta Input pode ser recalculado após meta
              const pm = meta > 0 ? (Number(fin.previsto || 0) / meta) * 100 : 0;
              setPercentMetaInput(Number(fin.percentMeta || pm));
              // Carregar mês de entrada na meta se presente (formato YYYY-MM)
              if (fin.mesEntradaMeta) {
                const [y, m] = fin.mesEntradaMeta.split('-');
                if (y && m) {
                  setMesEntradaMeta(m);
                  setAnoEntradaMeta(Number(y));
                }
              }
            } else {
              resetOsFields();
            }
          }
        }
      }
    } catch (e) {
      console.error('Erro ao carregar dados financeiros', e);
    }
  };

  useEffect(() => { carregarDados(); }, [modo, mes, ano, osSelecionada]);

  // Carregar dados anuais para o gráfico quando em visualização
  useEffect(() => {
    if (modo === 'visualizacao') {
      carregarDadosAnuais();
    }
  }, [modo, ano]);

  // Restaurar último mês/ano usados na GER_FIN e persistir mudanças
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const storedMes = localStorage.getItem('gerfinMes');
    const storedAno = localStorage.getItem('gerfinAno');
    const currentMes = String(new Date().getMonth() + 1).padStart(2, '0');
    if (storedMes) setMes(storedMes); else setMes(currentMes);
    if (storedAno) setAno(Number(storedAno));
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (mes) localStorage.setItem('gerfinMes', mes);
    localStorage.setItem('gerfinAno', String(ano));
  }, [mes, ano]);

  // Carregar OS para cadastro
  useEffect(() => {
    const loadOS = async () => {
      try {
        const r = await fetch('/api/ordens-servico');
        if (!r.ok) return;
        const all = await r.json();
        const ativas = (all || []).filter((o:any)=> o.status === 'ativa').map((o:any)=>({id:o.id, codigo_os:o.codigo_os, descricao:o.descricao || ''}));
        setOsLista(ativas);
      } catch(e) { console.error('Erro carregar OS lista', e); }
    };
    if (modo === 'cadastro') loadOS();
  }, [modo]);

  // Recalcular lucro e percent meta dinamicamente
  useEffect(() => {
    setLucroInput(previstoInput - gastoInput);
    if (metaMensalInput > 0) {
      setPercentMetaInput((previstoInput / metaMensalInput) * 100);
    } else {
      setPercentMetaInput(0);
    }
  }, [previstoInput, gastoInput, metaMensalInput]);

  // Thousand separator helper (no currency symbol)
  const fmtThousands = (n:number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // Force caret to start on focus for currency inputs
  const focusStart = (el: HTMLInputElement) => {
    requestAnimationFrame(() => {
      try { el.setSelectionRange(0,0); } catch {}
    });
  };

  // Shared editing flags for other currency fields
  const [editingPrevisto, setEditingPrevisto] = useState(false);
  const [editingGasto, setEditingGasto] = useState(false);
  const [editingLucro, setEditingLucro] = useState(false);

  // Reseta todos os campos relacionados à OS selecionada
  const resetOsFields = () => {
    setPrevistoInput(0);
    setGastoInput(0);
    setLucroInput(0);
    setPercentMetaInput(0);
    setEditingPrevisto(false);
    setEditingGasto(false);
    setEditingLucro(false);
    setMesEntradaMeta('');
    setAnoEntradaMeta(new Date().getFullYear());
    setMsg(null);
  };

  const salvarCadastro = async (e: React.FormEvent) => {
    e.preventDefault();
  };

  const salvarMeta = async () => {
    if (!mes) { setMsg('Selecione mês.'); return; }
    setSalvando(true); setMsg(null);
    const mesParam = `${ano}-${mes}`;
    try {
      const payload = { metaMensal: { mes: mesParam, metaFaturamento: metaMensalInput } };
      const res = await fetch('/api/ger/admin-fields', { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Falha ao salvar meta');
      setMsg('Meta salva/atualizada');
      await carregarDados();
    } catch (e:any) {
      setMsg(e.message || 'Erro ao salvar meta');
    } finally { setSalvando(false); }
  };

  const salvarOS = async () => {
    if (!mes || !osSelecionada) { setMsg('Selecione mês e OS.'); return; }
    if (!mesEntradaMeta) { setMsg('Selecione o mês de entrada na meta.'); return; }
    setSalvando(true); setMsg(null);
    const mesParam = `${ano}-${mes}`;
    const mesEntradaMetaFormatted = `${anoEntradaMeta}-${mesEntradaMeta}`;
    try {
      const payload: any = {
        mes: mesParam,
        osFinanceiro: {
          osId: osSelecionada,
          previsto: previstoInput,
          gasto: gastoInput,
          observacoes: '',
          percentMeta: percentMetaInput,
          mesEntradaMeta: mesEntradaMetaFormatted
        }
      };
      const res = await fetch('/api/ger/admin-fields', { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
      if (!res.ok) throw new Error('Falha ao salvar OS');
      setMsg('Dados da OS salvos/atualizados');
      await carregarDados();
    } catch (e:any) {
      setMsg(e.message || 'Erro ao salvar OS');
    } finally { setSalvando(false); }
  };

  // Simple client-side guard: redirect if not authenticated for financeiro
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const auth = localStorage.getItem('financeiroAuth');
    if (auth !== 'ok') {
      router.replace('/usuarios_sistema');
    }
  }, [router]);

  return (
    <div className="gerfin-page gerfin-theme">
      <div className="gerfin-layout">
        <div className="gerfin-filtros">
          <div className="gerfin-tabs">
            <button className={`tab-btn ${modo==='visualizacao'?'active':''}`} onClick={()=>setModo('visualizacao')}>Visualização</button>
            <button className={`tab-btn ${modo==='cadastro'?'active':''}`} onClick={()=>setModo('cadastro')}>Cadastro</button>
          </div>
          <div className="filtro-mensal">
            <div className="mes-lista">
              {MESES.map(m => (
                <button
                  key={m}
                  className={`mes-item ${mes===m?'active':''}`}
                  onClick={()=>setMes(m)}
                  title={`Mês ${m}`}
                >{m}</button>
              ))}
            </div>
            <div className="ano-input">
              <label>Ano</label>
              <input type="number" value={ano} onChange={(e)=>setAno(Number(e.target.value))} />
            </div>
          </div>
        </div>

        <section className="gerfin-conteudo">
          {modo==='visualizacao' && (
            <div className="card">
              <div className="meta-comparativo-chart">
                <h4>Atingimento de Metas - {ano}</h4>
                <div className="chart-container">
                  {dadosAnuais.map((d) => {
                    const getColor = (perc: number) => {
                      if (perc < 40) return '#e74c3c'; // vermelho
                      if (perc < 80) return '#f39c12'; // laranja
                      if (perc <= 100) return '#27ae60'; // verde
                      return '#3498db'; // azul
                    };
                    const barHeight = Math.min(d.percentual, 120); // cap visual at 120%
                    const cor = getColor(d.percentual);
                    return (
                      <div key={d.mes} className="chart-bar-col">
                        <span className="chart-percentage-top">{d.percentual.toFixed(1)}%</span>
                        <div className="chart-bar-wrapper">
                          <div 
                            className="chart-bar-vertical" 
                            style={{ height: `${barHeight}%`, backgroundColor: cor }}
                          />
                        </div>
                        <span className="chart-label-bottom">{d.mes}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          {modo==='cadastro' && (
            <div className="card">
              <h3>Resumo Financeiro</h3>
              {mes ? (
                <div className="kpi-grid">
                  <div className="kpi-item"><span>Mês:</span><strong>{mes}/{ano}</strong></div>
                  <div className="kpi-item"><span>Meta mensal:</span><strong>R$ {metaMensal.toFixed(2)}</strong></div>
                  <div className="kpi-item"><span>Total previsto (OS):</span><strong>R$ {resumoPrevisto.toFixed(2)}</strong></div>
                  <div className="kpi-item"><span>Total gasto (OS):</span><strong>R$ {resumoGasto.toFixed(2)}</strong></div>
                  <div className="kpi-item"><span>Atingimento (previsto/meta):</span><strong>{metaMensal>0? Math.min(100, Math.round((resumoPrevisto/metaMensal)*100)) : 0}%</strong></div>
                </div>
              ) : (
                <p>Selecione mês/ano para visualizar o resumo.</p>
              )}
              <h3 style={{marginTop: '16px'}}>Cadastro Financeiro</h3>
              <form onSubmit={(e)=> e.preventDefault()} className="cadastro-form">
                <div className="form-row">
                  <label>Meta mensal (R$)
                    <input
                      type="text"
                      value={(editingMeta ? (metaMensalInput ? metaMensalInput.toString() : '') : fmtThousands(metaMensalInput)) + ',00'}
                      onFocus={(e)=> { setEditingMeta(true); focusStart(e.target); }}
                      onBlur={()=> { setEditingMeta(false); }}
                      onChange={(e)=> {
                        // Remove tudo que não for dígito antes da vírgula
                        const parte = e.target.value.split(',')[0];
                        const raw = parte.replace(/[^0-9]/g,'');
                        setMetaMensalInput(raw ? Number(raw) : 0);
                      }}
                      placeholder="Ex: 120000 para 120 mil"
                    />
                  </label>
                  <div className="form-actions">
                    <button type="button" onClick={salvarMeta} disabled={salvando}>{metaMensalInput===0 ? 'Salvar meta do mês' : 'Alterar meta do mês'}</button>
                  </div>
                </div>
                <div className="form-row">
                  <label>OS
                    <select value={osSelecionada ?? ''} onChange={(e)=> { const novo = e.target.value? Number(e.target.value): null; setOsSelecionada(novo); resetOsFields(); }}>
                      <option value="">Selecione...</option>
                      {osLista.map(o => (
                        <option key={o.id} value={o.id}>{o.codigo_os} {o.descricao? ' - '+o.descricao: ''}</option>
                      ))}
                    </select>
                  </label>
                </div>
                {osSelecionada && (
                  <>
                    <div className="form-row-mes-entrada">
                      <label>Mês de entrada na meta
                        <select value={mesEntradaMeta} onChange={(e)=>setMesEntradaMeta(e.target.value)}>
                          <option value="">Selecione o mês...</option>
                          {MESES.map(m => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </label>
                      <label>Ano de entrada
                        <input type="number" value={anoEntradaMeta} onChange={(e)=>setAnoEntradaMeta(Number(e.target.value))} />
                      </label>
                    </div>
                    <div className="form-grid">
                      <label>Estimado (Previsto R$)
                        <input
                          type="text"
                          value={(editingPrevisto ? (previstoInput ? previstoInput.toString() : '') : fmtThousands(previstoInput)) + ',00'}
                          onFocus={(e)=> { setEditingPrevisto(true); focusStart(e.target); }}
                          onBlur={()=> setEditingPrevisto(false)}
                          onChange={(e)=> {
                            const parte = e.target.value.split(',')[0];
                            const raw = parte.replace(/[^0-9]/g,'');
                            setPrevistoInput(raw ? Number(raw) : 0);
                          }}
                        />
                      </label>
                      <label>Real (Gasto R$)
                        <input
                          type="text"
                          value={(editingGasto ? (gastoInput ? gastoInput.toString() : '') : fmtThousands(gastoInput)) + ',00'}
                          onFocus={(e)=> { setEditingGasto(true); focusStart(e.target); }}
                          onBlur={()=> setEditingGasto(false)}
                          onChange={(e)=> {
                            const parte = e.target.value.split(',')[0];
                            const raw = parte.replace(/[^0-9]/g,'');
                            setGastoInput(raw ? Number(raw) : 0);
                          }}
                        />
                      </label>
                      <label>Lucro (R$)
                        <input
                          type="text"
                          value={(editingLucro ? (lucroInput ? lucroInput.toString() : '') : fmtThousands(lucroInput)) + ',00'}
                          onFocus={(e)=> { setEditingLucro(true); focusStart(e.target); }}
                          onBlur={()=> setEditingLucro(false)}
                          onChange={(e)=> {
                            const parte = e.target.value.split(',')[0];
                            const raw = parte.replace(/[^0-9]/g,'');
                            setLucroInput(raw ? Number(raw) : 0);
                          }}
                        />
                      </label>
                      <label>% da Meta
                        <input type="number" value={percentMetaInput} onChange={(e)=>setPercentMetaInput(Number(e.target.value))} />
                      </label>
                    </div>
                    <div className="form-actions">
                      <button type="button" onClick={salvarOS} disabled={salvando}>{(previstoInput===0 && gastoInput===0) ? 'Salvar OS' : 'Alterar OS'}</button>
                      {msg && <span className="form-msg">{msg}</span>}
                    </div>
                  </>
                )}
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export default GER_FIN;
