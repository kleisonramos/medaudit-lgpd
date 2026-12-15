export function mostrarToast(mensagem, tipo = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${tipo === 'error' ? 'error' : ''}`;
  toast.textContent = mensagem;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 5000);
}

function calcularStatusSLA(guia) {
  if (guia.status !== 'PENDENTE') {
    return `<span class="text-slate">Concluído</span>`;
  }
  if (guia.carater_atendimento === 'URGENCIA' || guia.sla_horas === 0) {
    return `<span class="sla-crit">🚨 URGÊNCIA (Imediato)</span>`;
  }

  const horasDecorridas = (Date.now() - new Date(guia.criado_em).getTime()) / 3600000;
  const horasRestantes = Math.round(guia.sla_horas - horasDecorridas);

  if (horasRestantes <= 24) {
    return `<span class="sla-crit">⚠️ Crítico (${Math.max(0, horasRestantes)}h rest.)</span>`;
  }
  const dias = Math.ceil(horasRestantes / 24);
  return `<span class="sla-ok">✔ No prazo (~${dias}d úteis)</span>`;
}

export function renderizarKPIs(guias) {
  document.getElementById('kpi-total').textContent = guias.length;
  document.getElementById('kpi-pendentes').textContent = guias.filter(g => g.status === 'PENDENTE').length;
  document.getElementById('kpi-glosadas').textContent = guias.filter(g => g.status === 'GLOSADA').length;

  const riscoSla = guias.filter(g => {
    if (g.status !== 'PENDENTE') return false;
    if (g.carater_atendimento === 'URGENCIA') return true;
    const decorridas = (Date.now() - new Date(g.criado_em).getTime()) / 3600000;
    return (g.sla_horas - decorridas) <= 24;
  }).length;

  document.getElementById('kpi-risco-sla').textContent = riscoSla;
}

export function renderizarTabelaGuias(guias, perfilAtivo, onAbrirAuditoria) {
  const tbody = document.getElementById('guias-tbody');
  tbody.innerHTML = '';

  if (guias.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center;padding:24px;">Nenhuma guia encontrada para os filtros aplicados.</td></tr>`;
    return;
  }

  guias.forEach(guia => {
    const tr = document.createElement('tr');
    const badgeClass = `badge-${guia.status.toLowerCase()}`;

    const acaoHtml = perfilAtivo === 'AUDITOR'
      ? `<button class="btn btn-sm btn-primary btn-auditar" data-id="${guia.id}">Auditar / Sigilo</button>`
      : `<button class="btn btn-sm btn-secondary btn-auditar" data-id="${guia.id}" title="Testar bloqueio RBAC na API">Inspecionar</button>`;

    tr.innerHTML = `
      <td data-label="Protocolo ANS"><strong>${guia.protocolo_ans}</strong></td>
      <td data-label="Beneficiário">${guia.beneficiario_nome}</td>
      <td data-label="CPF (LGPD)"><span class="masked-tag">${guia.beneficiario_cpf}</span></td>
      <td data-label="Procedimento"><strong>${guia.codigo_tuss}</strong><br><small>${guia.descricao_procedimento}</small></td>
      <td data-label="CID-10"><span class="masked-tag">${guia.cid10}</span></td>
      <td data-label="Prazo ANS">${calcularStatusSLA(guia)}</td>
      <td data-label="Status"><span class="badge ${badgeClass}">${guia.status}</span></td>
      <td data-label="Ações">${acaoHtml}</td>
    `;

    tr.querySelector('.btn-auditar').addEventListener('click', () => onAbrirAuditoria(guia));
    tbody.appendChild(tr);
  });
}

export function renderizarTabelaLogs(logs) {
  const tbody = document.getElementById('logs-tbody');
  tbody.innerHTML = '';

  logs.forEach(log => {
    const tr = document.createElement('tr');
    const isAlerta = log.acao === 'TENTATIVA_ACESSO_NEGADO' || log.acao === 'REVELOU_DADO_SENSIVEL';

    tr.innerHTML = `
      <td data-label="#ID"><strong>#${log.id}</strong></td>
      <td data-label="Timestamp"><small>${new Date(log.timestamp_utc).toLocaleString('pt-BR')}</small></td>
      <td data-label="Usuário / Perfil">${log.usuario_email}<br><span class="badge badge-pendente">${log.perfil_rbac}</span></td>
      <td data-label="Evento"><strong style="color:${isAlerta ? '#dc2626' : '#0f2942'}">${log.acao}</strong></td>
      <td data-label="Alvo"><code>${log.protocolo_alvo}</code></td>
      <td data-label="Detalhes">${log.detalhes_evento}</td>
      <td data-label="SHA-256"><span class="hash-cell" title="${log.hash_atual}">${log.hash_atual.slice(0, 16)}...</span></td>
    `;
    tbody.appendChild(tr);
  });
}

export function atualizarStatusCadeiaTopbar(integro) {
  const badge = document.getElementById('chain-status-badge');
  if (integro) {
    badge.className = 'status-pill status-ok';
    badge.innerHTML = '<span class="dot"></span> Cadeia SHA-256 Íntegra';
  } else {
    badge.className = 'status-pill status-alert';
    badge.innerHTML = '<span class="dot"></span> ALERTA: Violação de Hash!';
  }
}
