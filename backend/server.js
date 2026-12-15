const express = require('express');
const cors = require('cors');
const path = require('path');
const { initDatabase, all, get, run } = require('./database');
const { popularBancoSeVazio } = require('./seed');
const { autenticarSessao, exigirPerfil } = require('./middlewares/rbac');
const { sanitizarGuiaParaListagem } = require('./middlewares/privacyFilter');
const { registrarLog, verificarIntegridadeCadeia } = require('./middlewares/auditLogger');

const app = express();
const PORT = 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));


const MOTIVOS_GLOSA_TISS = {
  '1001': 'Beneficiário com período de carência / CPT não cumprido',
  '1403': 'Procedimento solicitado incompatível com o CID-10 informado',
  '1801': 'Ausência de relatório médico / exames prévios comprobatórios',
  '2205': 'Solicitação em duplicidade dentro do período regulamentar',
  '2509': 'Procedimento fora do Rol da ANS sem comprovação de eficácia científica'
};

// Rota pública de Healthcheck
app.get('/api/health', (req, res) => {
  res.json({ status: 'ONLINE', sistema: 'MedAudit LGPD', conformidade: ['ANS RN 259/566', 'TISS 4.01', 'LGPD Art. 11'] });
});

// 1. Listar Guias (Retorna dados sensíveis MASCARADOS na origem para todos os perfis)
app.get('/api/guias', autenticarSessao, async (req, res) => {
  try {
    const guias = await all('SELECT * FROM guias_medicas ORDER BY id DESC');
    const guiasSanitizadas = guias.map(sanitizarGuiaParaListagem);
    res.json(guiasSanitizadas);
  } catch (err) {
    res.status(500).json({ erro: 'Erro interno ao consultar fila de regulação.' });
  }
});

// 2. Cadastrar Nova Guia TISS (Exclusivo ATENDENTE - Segregação de Funções)
app.post('/api/guias', autenticarSessao, exigirPerfil('ATENDENTE'), async (req, res) => {
  try {
    const {
      beneficiario_nome,
      beneficiario_cpf,
      numero_carteira,
      codigo_tuss,
      descricao_procedimento,
      cid10,
      carater_atendimento,
      sla_horas,
      base_legal_lgpd
    } = req.body;

    if (!beneficiario_nome || !beneficiario_cpf || !codigo_tuss || !cid10 || !base_legal_lgpd) {
      return res.status(400).json({ erro: 'Campos obrigatórios da guia TISS ou Base Legal LGPD ausentes.' });
    }

    const protocoloAns = `${new Date().getFullYear()}${Math.floor(1000000000 + Math.random() * 9000000000)}`;
    const agora = new Date().toISOString();

    const resultado = await run(
      `INSERT INTO guias_medicas (
        protocolo_ans, beneficiario_nome, beneficiario_cpf, numero_carteira,
        codigo_tuss, descricao_procedimento, cid10, carater_atendimento,
        sla_horas, base_legal_lgpd, status, criado_por, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDENTE', ?, ?, ?)`,
      [
        protocoloAns, beneficiario_nome, beneficiario_cpf, numero_carteira || '0045.0000.0000-00',
        codigo_tuss, descricao_procedimento, cid10.toUpperCase(), carater_atendimento || 'ELETIVA',
        sla_horas ?? 168, base_legal_lgpd, req.user.email, agora, agora
      ]
    );

    await registrarLog({
      usuario_email: req.user.email,
      perfil_rbac: req.user.role,
      acao: 'CRIOU_GUIA',
      protocolo_alvo: protocoloAns,
      detalhes_evento: `Nova guia TISS (${codigo_tuss}) registrada sob hipótese legal: ${base_legal_lgpd}.`
    });

    const novaGuia = await get('SELECT * FROM guias_medicas WHERE id = ?', [resultado.id]);
    res.status(201).json(sanitizarGuiaParaListagem(novaGuia));
  } catch (err) {
    res.status(500).json({ erro: 'Falha ao registrar guia médica.' });
  }
});

// 3. Quebra de Sigilo Auditada (Exclusivo AUDITOR)
app.get('/api/guias/:id/revelar', autenticarSessao, exigirPerfil('AUDITOR'), async (req, res) => {
  try {
    const guia = await get('SELECT * FROM guias_medicas WHERE id = ?', [req.params.id]);
    if (!guia) return res.status(404).json({ erro: 'Guia não encontrada.' });

    await registrarLog({
      usuario_email: req.user.email,
      perfil_rbac: req.user.role,
      acao: 'REVELOU_DADO_SENSIVEL',
      protocolo_alvo: guia.protocolo_ans,
      detalhes_evento: `Auditor visualizou CPF completo e CID-10 (${guia.cid10}) para análise clínica.`
    });

    res.json({ ...guia, dados_mascarados: false });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao processar quebra de sigilo auditada.' });
  }
});

// 4. Decisão de Auditoria Médica / Faturamento (Exclusivo AUDITOR)
app.patch('/api/guias/:id/auditar', autenticarSessao, exigirPerfil('AUDITOR'), async (req, res) => {
  try {
    const { status, codigo_glosa_tiss, parecer_auditor } = req.body;
    const guia = await get('SELECT * FROM guias_medicas WHERE id = ?', [req.params.id]);

    if (!guia) return res.status(404).json({ erro: 'Guia não encontrada.' });
    if (!['AUTORIZADA', 'GLOSADA'].includes(status)) {
      return res.status(400).json({ erro: 'Status de auditoria inválido. Use AUTORIZADA ou GLOSADA.' });
    }

    if (status === 'GLOSADA') {
      if (!codigo_glosa_tiss || !MOTIVOS_GLOSA_TISS[codigo_glosa_tiss]) {
        return res.status(400).json({ erro: 'Para glosar, selecione um código válido da Tabela 38 TISS/ANS.' });
      }
      if (!parecer_auditor || parecer_auditor.trim().length < 10) {
        return res.status(400).json({ erro: 'A regulamentação da ANS exige parecer técnico fundamentado (mínimo 10 caracteres).' });
      }
    }

    const agora = new Date().toISOString();
    await run(
      `UPDATE guias_medicas
       SET status = ?, codigo_glosa_tiss = ?, parecer_auditor = ?, atualizado_em = ?
       WHERE id = ?`,
      [status, status === 'GLOSADA' ? codigo_glosa_tiss : null, parecer_auditor || 'Autorizado conforme protocolo clínico.', agora, guia.id]
    );

    await registrarLog({
      usuario_email: req.user.email,
      perfil_rbac: req.user.role,
      acao: status === 'AUTORIZADA' ? 'AUTORIZOU_GUIA' : 'GLOSOU_GUIA',
      protocolo_alvo: guia.protocolo_ans,
      detalhes_evento: status === 'AUTORIZADA'
        ? `Guia autorizada. Parecer: ${parecer_auditor || 'Conforme protocolo.'}`
        : `Guia glosada [TISS ${codigo_glosa_tiss} - ${MOTIVOS_GLOSA_TISS[codigo_glosa_tiss]}]. Parecer: ${parecer_auditor}`
    });

    const atualizada = await get('SELECT * FROM guias_medicas WHERE id = ?', [guia.id]);
    res.json(sanitizarGuiaParaListagem(atualizada));
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao salvar parecer de auditoria.' });
  }
});

// 5. Console Forense do DPO: Listar Trilha de Auditoria (Exclusivo DPO)
app.get('/api/logs', autenticarSessao, exigirPerfil('DPO'), async (req, res) => {
  try {
    const logs = await all('SELECT * FROM audit_logs ORDER BY id DESC');
    res.json(logs);
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao carregar trilha de auditoria.' });
  }
});

// 6. Verificar Integridade Criptográfica SHA-256 (Exclusivo DPO)
app.get('/api/logs/verificar-integridade', autenticarSessao, exigirPerfil('DPO'), async (req, res) => {
  try {
    const relatorio = await verificarIntegridadeCadeia();

    await registrarLog({
      usuario_email: req.user.email,
      perfil_rbac: req.user.role,
      acao: 'VERIFICOU_INTEGRIDADE',
      protocolo_alvo: 'CADEIA_SHA256',
      detalhes_evento: relatorio.integro
        ? `Auditoria forense concluída: ${relatorio.total_registros_auditados} blocos íntegros.`
        : `ALERTA CRÍTICO: Violação de integridade detectada em ${relatorio.falhas.length} registro(s)!`
    });

    res.json(relatorio);
  } catch (err) {
    res.status(500).json({ erro: 'Falha ao executar auditoria criptográfica.' });
  }
});

// 7. Simular Ataque / Adulteração Direta no Banco (Recurso Didático para Demonstração)
app.post('/api/logs/simular-adulteracao', autenticarSessao, exigirPerfil('DPO'), async (req, res) => {
  try {
    const alvo = await get('SELECT id, protocolo_alvo FROM audit_logs WHERE id = 2');
    if (!alvo) return res.status(404).json({ erro: 'Registro insuficiente para simulação.' });

    // Simula um invasor alterando um log diretamente via SQL sem recalcular a cadeia SHA-256
    await run(
      `UPDATE audit_logs SET detalhes_evento = '[DADO ADULTERADO POR INVASOR EXTERNO]' WHERE id = ?`,
      [alvo.id]
    );

    res.json({
      mensagem: `Simulação executada: o registro de log #${alvo.id} foi modificado diretamente no banco de dados. Clique em "Verificar Integridade SHA-256" para auditar.`
    });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao simular adulteração.' });
  }
});

// 8. Restaurar Ambiente de Demonstração
app.post('/api/admin/reset-demo', async (req, res) => {
  try {
    await popularBancoSeVazio(true);
    res.json({ mensagem: 'Ambiente de demonstração restaurado com sucesso (dados e cadeia SHA-256 íntegros).' });
  } catch (err) {
    res.status(500).json({ erro: 'Erro ao restaurar banco de demonstração.' });
  }
});

// Inicialização
initDatabase()
  .then(() => popularBancoSeVazio(false))
  .then(() => {
    app.listen(PORT, () => {
      console.log(`🛡️  MedAudit LGPD Back-End rodando em http://localhost:${PORT}`);
      console.log(`📋 Conformidade ativa: ANS RN 259/566 | TISS Tabela 38 | LGPD Zero-Trust + SHA-256`);
    });
  })
  .catch((err) => {
    console.error('Erro fatal ao inicializar banco de dados:', err);
  });
