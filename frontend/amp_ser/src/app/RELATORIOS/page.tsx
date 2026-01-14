"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./relatorios_design.scss";

export default function Relatorios() {
  const router = useRouter();
  const [tecnicoAberto, setTecnicoAberto] = useState(false);

  return (
    <div className="relatorios-page">
      <div className="relatorios-header">
        <Link href="/" className="btn-voltar">← Voltar</Link>
        <h1>Relatórios</h1>
      </div>
      <div className="relatorios-content">
        <div className="relatorios-lista">
          <button className="relatorio-item" onClick={() => router.push('/RELATORIOS/entrada')}>
            <div className="relatorio-titulo">Relatório de Entrada</div>
            <div className="relatorio-desc">Documentação de entrada de equipamentos</div>
          </button>

          <button 
            className={`relatorio-item ${tecnicoAberto ? 'ativo' : ''}`}
            onClick={() => setTecnicoAberto(!tecnicoAberto)}
          >
            <div className="relatorio-titulo">Relatório Técnico {tecnicoAberto ? '▼' : '▶'}</div>
            <div className="relatorio-desc">Relatórios técnicos por tipo de equipamento</div>
          </button>

          {tecnicoAberto && (
            <div className="relatorio-gaveta">
              <button className="relatorio-sub-item">
                <div className="sub-titulo">Cilindro</div>
                <div className="sub-desc">Relatório técnico de cilindros hidráulicos</div>
              </button>
              <button className="relatorio-sub-item">
                <div className="sub-titulo">Redutor</div>
                <div className="sub-desc">Relatório técnico de redutores</div>
              </button>
              <button className="relatorio-sub-item">
                <div className="sub-titulo">Bombas</div>
                <div className="sub-desc">Relatório técnico de bombas hidráulicas</div>
              </button>
            </div>
          )}

          <button className="relatorio-item">
            <div className="relatorio-titulo">Relatório de Saída</div>
            <div className="relatorio-desc">Documentação de saída de equipamentos</div>
          </button>
        </div>
      </div>
    </div>
  );
}
