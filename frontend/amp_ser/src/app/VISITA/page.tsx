import React from "react";

const VISITA = () => {
    return(
        <>
            <form>
                <div className="" id="cabecalho-visita">
                    <div>
                        <div>
                            <h1>VISITA TECNICA</h1>

                        </div>
                        <div id="logo-e-dados">

                        </div>
                    </div>

                    <div>
                        <div id="dados-empresa">
                            <h1>Dados da Empresa</h1>
                        </div>
                        <div id="dados-visita">
                            <h1>Dados da Visita</h1>
                            <h3>Hora de chegada</h3>
                            <h3>Hora de Saida</h3>
                        </div>
                    </div>
                    <div></div>
                </div>

                <div id="corpo-visita">
                    <div id="informacoes-maquina">
                        <h1>Escopo da Visita</h1>
                    </div>
                    <div>
                        <h2>Servicos Realizados</h2>
                        <h2>Fotos</h2>
                        <h2>Relatorio</h2>
                    </div>
                </div>
                

                <div id="rodape-visita">
                    <div>
                        <h3>Tecnico Responsavel</h3>
                        <h3>Assinatura do Tecnico</h3>
                        <h3>Documento:</h3>

                        <h3>Responsavel pela visita</h3>
                        <h3>Assinatura do Responsavel</h3>
                        <h3>Documento:</h3>
                    </div>
                </div>

            </form>
        </>
    )    
}

export default VISITA;