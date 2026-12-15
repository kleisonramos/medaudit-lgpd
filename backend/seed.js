const { get, run } = require('./database');
const { registrarLog } = require('./middlewares/auditLogger');

const GUIAS_INICIAIS = [
  {
    protocolo_ans: '20261215000101',
    beneficiario_nome: 'Mariana Silva Costa',
    beneficiario_cpf: '384.912.045-19',
    numero_carteira: '0045.8812.9901-01',
    codigo_tuss: '10101012',
    descricao_procedimento: 'Consulta em Consultório / Eletiva',
    cid10: 'R07.4',
    carater_atendimento: 'URGENCIA',
    sla_horas: 0,
    base_legal_lgpd: "Art. 11, II, 'f' - Tutela da Saúde",
    status: 'PENDENTE',
    codigo_glosa_tiss: null,
    parecer_auditor: null,
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 1
  },
  {
    protocolo_ans: '20261215000102',
    beneficiario_nome: 'Carlos Eduardo Mendes',
    beneficiario_cpf: '129.483.770-82',
    numero_carteira: '0045.3310.4412-00',
    codigo_tuss: '41001010',
    descricao_procedimento: 'Tomografia Computadorizada de Crânio (PAC)',
    cid10: 'G43.9',
    carater_atendimento: 'ELETIVA',
    sla_horas: 504, // 21 dias (RN 259)
    base_legal_lgpd: "Art. 11, II, 'f' - Tutela da Saúde",
    status: 'PENDENTE',
    codigo_glosa_tiss: null,
    parecer_auditor: null,
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 48
  },
  {
    protocolo_ans: '20261215000103',
    beneficiario_nome: 'Helena Aparecida Souza',
    beneficiario_cpf: '512.094.881-30',
    numero_carteira: '0045.7741.2098-02',
    codigo_tuss: '31009050',
    descricao_procedimento: 'Colecistectomia Videolaparoscópica',
    cid10: 'K80.2',
    carater_atendimento: 'ELETIVA',
    sla_horas: 504,
    base_legal_lgpd: "Art. 11, II, 'a' - Obrigação Regulatória ANS",
    status: 'GLOSADA',
    codigo_glosa_tiss: '1001',
    parecer_auditor: 'Beneficiário em cumprimento de Cobertura Parcial Temporária (CPT) para doença preexistente declarada.',
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 120
  },
  {
    protocolo_ans: '20261215000104',
    beneficiario_nome: 'Roberto Almeida Santos',
    beneficiario_cpf: '673.219.554-04',
    numero_carteira: '0045.1109.6654-00',
    codigo_tuss: '40901114',
    descricao_procedimento: 'Ultrassonografia de Abdome Total',
    cid10: 'R10.4',
    carater_atendimento: 'ELETIVA',
    sla_horas: 168, // 7 dias úteis (RN 259)
    base_legal_lgpd: "Art. 11, II, 'f' - Tutela da Saúde",
    status: 'AUTORIZADA',
    codigo_glosa_tiss: null,
    parecer_auditor: 'Indicação clínica compatível com protocolo assistencial vigente.',
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 72
  },
  {
    protocolo_ans: '20261215000105',
    beneficiario_nome: 'Fernanda Oliveira Lima',
    beneficiario_cpf: '890.441.230-77',
    numero_carteira: '0045.9982.1130-01',
    codigo_tuss: '20104090',
    descricao_procedimento: 'Sessão de Fisioterapia Motora (10 sessões)',
    cid10: 'M54.5',
    carater_atendimento: 'ELETIVA',
    sla_horas: 168,
    base_legal_lgpd: "Art. 11, II, 'f' - Tutela da Saúde",
    status: 'PENDENTE',
    codigo_glosa_tiss: null,
    parecer_auditor: null,
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 158 // Próximo de estourar o SLA de 168h!
  },
  {
    protocolo_ans: '20261215000106',
    beneficiario_nome: 'João Pedro Nascimento',
    beneficiario_cpf: '234.778.901-55',
    numero_carteira: '0045.6621.8834-00',
    codigo_tuss: '41001010',
    descricao_procedimento: 'Tomografia Computadorizada de Crânio (PAC)',
    cid10: 'Z00.0',
    carater_atendimento: 'ELETIVA',
    sla_horas: 504,
    base_legal_lgpd: "Art. 11, II, 'f' - Tutela da Saúde",
    status: 'GLOSADA',
    codigo_glosa_tiss: '1403',
    parecer_auditor: 'CID Z00.0 (Exame geral sem queixas) incompatível com procedimento de alta complexidade sem justificativa clínica.',
    criado_por: 'atendente@operadora.com.br',
    horas_atras: 96
  }
];

async function popularBancoSeVazio(forcarReset = false) {
  if (forcarReset) {
    await run('DELETE FROM guias_medicas');
    await run('DELETE FROM audit_logs');
    await run("DELETE FROM sqlite_sequence WHERE name IN ('guias_medicas', 'audit_logs')");
  }

  const existente = await get('SELECT COUNT(*) as total FROM guias_medicas');
  if (existente && existente.total > 0) return;

  for (const g of GUIAS_INICIAIS) {
    const dataCriacao = new Date(Date.now() - g.horas_atras * 3600 * 1000).toISOString();

    await run(
      `INSERT INTO guias_medicas (
        protocolo_ans, beneficiario_nome, beneficiario_cpf, numero_carteira,
        codigo_tuss, descricao_procedimento, cid10, carater_atendimento,
        sla_horas, base_legal_lgpd, status, codigo_glosa_tiss, parecer_auditor,
        criado_por, criado_em, atualizado_em
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        g.protocolo_ans, g.beneficiario_nome, g.beneficiario_cpf, g.numero_carteira,
        g.codigo_tuss, g.descricao_procedimento, g.cid10, g.carater_atendimento,
        g.sla_horas, g.base_legal_lgpd, g.status, g.codigo_glosa_tiss, g.parecer_auditor,
        g.criado_por, dataCriacao, dataCriacao
      ]
    );

    await registrarLog({
      usuario_email: g.criado_por,
      perfil_rbac: 'ATENDENTE',
      acao: 'CRIOU_GUIA',
      protocolo_alvo: g.protocolo_ans,
      detalhes_evento: `Solicitação TISS cadastrada (${g.codigo_tuss} - ${g.carater_atendimento}) sob base legal: ${g.base_legal_lgpd}.`
    });

    if (g.status !== 'PENDENTE') {
      await registrarLog({
        usuario_email: 'auditor@operadora.com.br',
        perfil_rbac: 'AUDITOR',
        acao: 'REVELOU_DADO_SENSIVEL',
        protocolo_alvo: g.protocolo_ans,
        detalhes_evento: 'Quebra de sigilo auditada para análise clínica de CID-10 e elegibilidade.'
      });

      await registrarLog({
        usuario_email: 'auditor@operadora.com.br',
        perfil_rbac: 'AUDITOR',
        acao: g.status === 'AUTORIZADA' ? 'AUTORIZOU_GUIA' : 'GLOSOU_GUIA',
        protocolo_alvo: g.protocolo_ans,
        detalhes_evento: g.status === 'AUTORIZADA'
          ? `Guia autorizada. Parecer: ${g.parecer_auditor}`
          : `Guia glosada (Código TISS ${g.codigo_glosa_tiss}). Parecer: ${g.parecer_auditor}`
      });
    }
  }
}

module.exports = { popularBancoSeVazio };
