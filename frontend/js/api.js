const API_BASE = 'http://localhost:3000/api';

const SESSOES_RBAC = {
  ATENDENTE: { role: 'ATENDENTE', email: 'atendente@operadora.com.br' },
  AUDITOR: { role: 'AUDITOR', email: 'auditor@operadora.com.br' },
  DPO: { role: 'DPO', email: 'dpo@operadora.com.br' }
};

let perfilAtual = 'AUDITOR';

export function setPerfilAtual(novoPerfil) {
  perfilAtual = novoPerfil;
}

export function getPerfilAtual() {
  return perfilAtual;
}

async function request(endpoint, options = {}) {
  const sessao = SESSOES_RBAC[perfilAtual];
  const headers = {
    'Content-Type': 'application/json',
    'x-user-role': sessao.role,
    'x-user-email': sessao.email,
    ...(options.headers || {})
  };

  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers
  });

  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.erro || `Erro HTTP ${response.status}`);
  }

  return data;
}

export const ApiService = {
  listarGuias: () => request('/guias'),
  criarGuia: (payload) => request('/guias', { method: 'POST', body: JSON.stringify(payload) }),
  revelarDadosGuia: (id) => request(`/guias/${id}/revelar`),
  auditarGuia: (id, payload) => request(`/guias/${id}/auditar`, { method: 'PATCH', body: JSON.stringify(payload) }),
  listarLogs: () => request('/logs'),
  verificarIntegridade: () => request('/logs/verificar-integridade'),
  simularAdulteracao: () => request('/logs/simular-adulteracao', { method: 'POST' }),
  resetarDemo: () => request('/admin/reset-demo', { method: 'POST' })
};