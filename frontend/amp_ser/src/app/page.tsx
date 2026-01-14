"use client";
import Image from "next/image";
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import "./home_design.scss";

interface OrdemDeServico {
  id: number;
  codigo: string;
  descricao: string;
  status: 'ativa' | 'inativa';
}

export default function Home() {
  const [showPedidoModal, setShowPedidoModal] = useState(false);
  const [ordens, setOrdens] = useState<OrdemDeServico[]>([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const fetchOrdensDeServico = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/ordens-servico');
      if (response.ok) {
        const data = await response.json();
        setOrdens(data);
      }
    } catch (err) {
      console.error('Erro ao buscar OS:', err);
    } finally {
      setLoading(false);
    }
  };

  const handlePedidoCompras = () => {
    setShowPedidoModal(true);
    fetchOrdensDeServico();
  };

  const selectOs = (osId: number) => {
    setShowPedidoModal(false);
    router.push(`/PEDIDOS_COMPRA?osId=${osId}`);
  };

  return (
    <div className="home-page">
      <header className="home-header">
        <div className="brand">
          <div className="brand-logo" />
          <div className="brand-title">Amparo Service</div>
        </div>
      </header>
      <div className="home-content">
        <div style={{marginBottom:12, color:'#59636e'}}>Selecione uma área para continuar:</div>
        <div className="nav-grid">
          <Link href="/CHAT" className="nav-card">
            <div className="nav-title">Chat de OS</div>
            <div className="nav-desc">Converse, anexe imagens e acompanhe trocas por OS.</div>
          </Link>
          <Link href="/ERP" className="nav-card">
            <div className="nav-title">ERP</div>
            <div className="nav-desc">Acompanhamento de alocações e ordens.</div>
          </Link>
          <Link href="/ADD_OS" className="nav-card">
            <div className="nav-title">Adicionar OS</div>
            <div className="nav-desc">Cadastrar novas ordens de serviço.</div>
          </Link>
          <div className="nav-card" onClick={handlePedidoCompras} style={{cursor: 'pointer'}}>
            <div className="nav-title">Pedido de Compras</div>
            <div className="nav-desc">Gerenciar pedidos de compra por OS.</div>
          </div>
        </div>
      </div>

      {showPedidoModal && (
        <div className="modal-overlay" onClick={() => setShowPedidoModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>Selecione uma OS</h3>
            {loading && <p>Carregando OS...</p>}
            {!loading && ordens.length === 0 && <p>Nenhuma OS encontrada.</p>}
            <div className="os-list">
              {ordens.map((os) => (
                <div
                  key={os.id}
                  className="os-item"
                  onClick={() => selectOs(os.id)}
                >
                  <div className="os-codigo">{os.codigo}</div>
                  <div className="os-desc">{os.descricao}</div>
                  <div className="os-status" style={{ backgroundColor: os.status === 'ativa' ? '#d4edda' : '#f8d7da', color: os.status === 'ativa' ? '#155724' : '#721c24' }}>
                    {os.status}
                  </div>
                </div>
              ))}
            </div>
            <button className="modal-close" onClick={() => setShowPedidoModal(false)}>Fechar</button>
          </div>
        </div>
      )}
    </div>
  );
}
