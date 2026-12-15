const { registrarLog } = require('./auditLogger');

const PERFIS_VALIDOS = ['ATENDENTE', 'AUDITOR', 'DPO'];

function autenticarSessao(req, res, next) {
  const role = (req.headers['x-user-role'] || '').toUpperCase();
  const email = req.headers['x-user-email'] || 'anonimo@operadora.com.br';

  if (!PERFIS_VALIDOS.includes(role)) {
    return res.status(401).json({
      erro: 'Sessão inválida ou perfil RBAC não informado no header x-user-role.'
    });
  }

  req.user = { role, email };
  next();
}

function exigirPerfil(...perfisPermitidos) {
  return async (req, res, next) => {
    if (!perfisPermitidos.includes(req.user.role)) {
      const protocoloAlvo = req.params.id ? `GUIA_ID_${req.params.id}` : 'SISTEMA_GERAL';

      await registrarLog({
        usuario_email: req.user.email,
        perfil_rbac: req.user.role,
        acao: 'TENTATIVA_ACESSO_NEGADO',
        protocolo_alvo: protocoloAlvo,
        detalhes_evento: `Bloqueio RBAC (403) ao tentar acessar ${req.method} ${req.originalUrl}. Permitido apenas para: ${perfisPermitidos.join(', ')}.`
      });

      return res.status(403).json({
        erro: `Acesso Negado (Segregação de Funções): o perfil ${req.user.role} não possui alçada para esta operação. Evento registrado na trilha de auditoria.`
      });
    }
    next();
  };
}

module.exports = { autenticarSessao, exigirPerfil };
