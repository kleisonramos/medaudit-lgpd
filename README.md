🛡️ MedAudit LGPD — Plataforma de Regulação Assistencial (ANS/TISS) \& Governança Forense de Dados



Arquitetura Zero-Trust aplicada à Saúde Suplementar: mitigando glosas financeiras, garantindo conformidade regulatória (ANS) e blindando dados pessoais sensíveis contra vazamentos e sanções da ANPD (LGPD).



🎯 O Problema Real e a Proposta de Valor



Na operação real das operadoras de planos de saúde, existem dois grandes riscos financeiros e jurídicos que raramente conversam nos sistemas legados:

1\. Risco Financeiro e Regulatório (ANS / TISS): Falhas na auditoria prévia, perda de prazos de garantia de atendimento (RN 259 / RN 566 da ANS) e inconsistências entre códigos TUSS e justificativas clínicas (CID-10) geram índices elevados de glosas evitáveis, retrabalho no faturamento e Notificações de Investigação Preliminar (NIP).

2\. Exposição de Dados Pessoais Sensíveis (LGPD / ANPD): Dados de saúde são classificados como Dados Pessoais Sensíveis (Art. 5º, II e Art. 11 da Lei 13.709/2018). Nos sistemas tradicionais, operadores possuem acesso irrestrito a CPFs e diagnósticos, e os logs de auditoria ficam em tabelas comuns passíveis de alteração — violando os princípios de Segurança, Prevenção e Responsabilização (Art. 6º) e expondo a instituição a sanções da ANPD.

A Solução — MedAudit LGPD:

Unifica a regulação assistencial TISS/TUSS com engenharia de Privacy by Design nativa. O dado sensível é ofuscado na origem (API Node.js), liberado apenas sob necessidade estrita (Need-to-Know) e rastreado por uma cadeia criptográfica imutável (SHA-256 Hash Chain).



🚀 Principais Funcionalidades e Engenharia Aplicada



• Mascaramento Server-Side (Zero-Trust API): A rota GET /api/guias sanitiza o payload no servidor antes do envio (\*\*\*.456.789-\*\* e \[PROTEGIDO LGPD]). Mesmo inspecionando a aba Network do navegador, dados sensíveis nunca trafegam sem alçada.

• Quebra de Sigilo Auditada (Need-to-Know): Para visualizar o CPF e o CID-10 completos, o Auditor Médico aciona um endpoint dedicado (GET /api/guias/:id/revelar), que grava obrigatoriamente o evento no banco antes de liberar a leitura.

• Segregação de Funções (RBAC): Controle de acesso baseado em papéis (ATENDENTE, AUDITOR, DPO). Tentativas de acesso indevido são bloqueadas com 403 Forbidden e registradas automaticamente na trilha de auditoria.

• Integridade Forense (SHA-256 Hash Chain): Cada log gravado possui uma assinatura criptográfica encadeada ao registro anterior (hash\_anterior + dados do evento). O Console do DPO conta com validador matemático e um simulador de adulteração direta no banco para demonstrar a detecção imediata de fraudes.

• Regras Reais de Saúde Suplementar: Catálogo de procedimentos TUSS, semáforo de prazos da RN 259/566, vinculação obrigatória de Base Legal LGPD (Art. 11) e negativas padronizadas pela Tabela 38 do TISS.



🛠️ Stack Tecnológica



• Front-End: HTML5 Semântico, CSS3 (Design System Corporativo Responsivo com Grid/Flexbox) e JavaScript ES6+ Modular (Vanilla JS).

• Back-End: Node.js, Express, API RESTful, Middlewares de RBAC e Sanitização de Privacidade.

• Banco de Dados \& Segurança: SQLite (node:sqlite / sqlite3 com tabela de logs Append-Only) e módulo nativo crypto (SHA-256).



⚙️ Como Executar Localmente





Pré-requisitos



• Node.js (v22+ recomendado para suporte nativo ao node:sqlite, ou v18+ com sqlite3).



Passo a passo



1\. Clone este repositório:bash

git clone https://github.com/SEU-USUARIO/medaudit-lgpd.git

cd medaudit-lgpd/backend

Use o código com cuidado.

2\. Instale as dependências:bash

npm install

Use o código com cuidado.

3\. Inicie o servidor (o banco de dados e os casos clínicos de demonstração serão criados automaticamente):bash

npm start

Use o código com cuidado.

4\. Acesse no navegador:text

http://localhost:3000

Use o código com cuidado.



🧪 Roteiro Rápido de Testes (Para Recrutadores e Avaliadores)



1\. Testar Privacidade na Origem: Na tela inicial, abra o DevTools (F12 -> Network -> guias) e observe que o JSON vindo da API já chega mascarado.

2\. Testar Auditoria \& Glosa TISS: Com o perfil Auditor Médico, clique em Auditar / Sigilo, acione Quebrar Sigilo e Revelar e glose uma guia usando um código da Tabela 38 da ANS.

3\. Testar Bloqueio RBAC (403): Troque a sessão no topo para Atendente e tente inspecionar/revelar uma guia para ver o bloqueio de segurança em ação.

4\. Testar Auditoria Forense (SHA-256): Troque para DPO / Encarregado LGPD, acesse o Console Forense, clique em Simular Adulteração no Banco e depois em Verificar Integridade SHA-256 para ver a detecção matemática da violação. Use Reset Demo para restaurar o ambiente.



👨‍💻 Autor



Desenvolvido por Kleison — Profissional com 20 anos de experiência na Saúde Suplementar (Unimed), atuação em Auditoria Médica, Faturamento TISS, TI e Governança de Dados como DPO (LGPD), unindo visão profunda de negócios à Engenharia de Software Full-Stack.

