import { ApiService, setPerfilAtual, getPerfilAtual } from './api.js';
import {
  mostrarToast,
  renderizarKPIs,
  renderizarTabelaGuias,
  renderizarTabelaLogs,
  atualizarStatusCadeiaTopbar
} from './ui.js';

let guiasCache = [];
let logsCache = [];

// Navegação entre abas
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', async () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));

    btn.classList.add('active');
    const targetId = btn.dataset.tab;
    document.getElementById(targetId).classList.add('active');

    if (targetId === 'tab-dpo') {
      await carregarConsoleDPO();
    }
  });
});

// Troca de Perfil RBAC
document.getElementById('role-select').addEventListener('change', async (e) => {
  setPerfilAtual(e.target.value);
  mostrarToast(`Sessão alterada para perfil: ${e.target.value}`);
  await carregarGuias();

  if (document.getElementById('tab-dpo').classList.contains('active')) {
    await carregarConsoleDPO();
  }
});

// Carregar Fila de Regulação
async function carregarGuias() {
  try {
    guiasCache = await ApiService.listarGuias();
    aplicarFiltros();
    renderizarKPIs(guiasCache);
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
}

function aplicarFiltros() {
  const termo = document.getElementById('search-input').value.toLowerCase();
  const status = document.getElementById('status-filter').value;

  const filtradas = guiasCache.filter(g => {
    const matchStatus = status === 'TODOS' || g.status === status;
    const matchTexto =
      g.protocolo_ans.toLowerCase().includes(termo) ||
      g.beneficiario_nome.toLowerCase().includes(termo) ||
      g.codigo_tuss.includes(termo);
    return matchStatus && matchTexto;
  });

  renderizarTabelaGuias(filtradas, getPerfilAtual(), abrirModalAuditoria);
}

document.getElementById('search-input').addEventListener('input', aplicarFiltros);
document.getElementById('status-filter').addEventListener('change', aplicarFiltros);

// Modal de Auditoria e Quebra de Sigilo
function abrirModalAuditoria(guia) {
  document.getElementById('modal-guia-id').value = guia.id;
  document.getElementById('modal-protocolo').textContent = guia.protocolo_ans;
  document.getElementById('modal-beneficiario').textContent = guia.beneficiario_nome;
  document.getElementById('modal-procedimento').textContent = `${guia.codigo_tuss} - ${guia.descricao_procedimento}`;
  document.getElementById('modal-base-legal').textContent = guia.base_legal_lgpd;

  document.getElementById('modal-cpf').textContent = guia.beneficiario_cpf;
  document.getElementById('modal-carteira').textContent = guia.numero_carteira;
  document.getElementById('modal-cid').textContent = guia.cid10;
  document.getElementById('parecer_auditor').value = guia.parecer_auditor || '';

  document.getElementById('modal-auditoria').classList.remove('hidden');
}

function fecharModal() {
  document.getElementById('modal-auditoria').classList.add('hidden');
}

document.getElementById('btn-fechar-modal').addEventListener('click', fecharModal);
document.getElementById('btn-cancelar-modal').addEventListener('click', fecharModal);

// Alternar exibição do campo de Glosa TISS
document.querySelectorAll('input[name="decisao"]').forEach(radio => {
  radio.addEventListener('change', (e) => {
    const grupoGlosa = document.getElementById('grupo-glosa');
    if (e.target.value === 'GLOSADA') {
      grupoGlosa.classList.remove('hidden');
    } else {
      grupoGlosa.classList.add('hidden');
    }
  });
});

// Botão Quebrar Sigilo Auditado
document.getElementById('btn-revelar-dados').addEventListener('click', async () => {
  const id = document.getElementById('modal-guia-id').value;
  try {
    const guiaCompleta = await ApiService.revelarDadosGuia(id);
    document.getElementById('modal-cpf').textContent = guiaCompleta.beneficiario_cpf;
    document.getElementById('modal-carteira').textContent = guiaCompleta.numero_carteira;
    document.getElementById('modal-cid').textContent = guiaCompleta.cid10;
    mostrarToast('Quebra de sigilo registrada na trilha de auditoria (LGPD Art. 11).');
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});

// Submeter Parecer de Auditoria
document.getElementById('form-auditoria').addEventListener('submit', async (e) => {
  e.preventDefault();
  const id = document.getElementById('modal-guia-id').value;
  const status = document.querySelector('input[name="decisao"]:checked').value;
  const codigo_glosa_tiss = document.getElementById('codigo_glosa_tiss').value;
  const parecer_auditor = document.getElementById('parecer_auditor').value;

  try {
    await ApiService.auditarGuia(id, { status, codigo_glosa_tiss, parecer_auditor });
    mostrarToast(`Guia ${status.toLowerCase()} com sucesso e log SHA-256 gravado!`);
    fecharModal();
    await carregarGuias();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});

// Máscara de CPF no cadastro
document.getElementById('beneficiario_cpf').addEventListener('input', (e) => {
  let v = e.target.value.replace(/\D/g, '').slice(0, 11);
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d)/, '$1.$2');
  v = v.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
  e.target.value = v;
});

// Cadastrar Nova Guia TISS
document.getElementById('form-nova-guia').addEventListener('submit', async (e) => {
  e.preventDefault();
  const selectTuss = document.getElementById('codigo_tuss');
  const optionSelecionada = selectTuss.options[selectTuss.selectedIndex];

  const payload = {
    beneficiario_nome: document.getElementById('beneficiario_nome').value,
    beneficiario_cpf: document.getElementById('beneficiario_cpf').value,
    numero_carteira: document.getElementById('numero_carteira').value,
    codigo_tuss: selectTuss.value,
    descricao_procedimento: optionSelecionada.dataset.desc,
    sla_horas: Number(optionSelecionada.dataset.sla),
    cid10: document.getElementById('cid10').value,
    carater_atendimento: document.getElementById('carater_atendimento').value,
    base_legal_lgpd: document.getElementById('base_legal_lgpd').value
  };

  try {
    await ApiService.criarGuia(payload);
    mostrarToast('Solicitação TISS cadastrada com sucesso!');
    e.target.reset();
    await carregarGuias();
    document.querySelector('[data-tab="tab-regulacao"]').click();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});

// Console Forense do DPO
async function carregarConsoleDPO() {
  try {
    logsCache = await ApiService.listarLogs();
    renderizarTabelaLogs(logsCache);
  } catch (err) {
    document.getElementById('logs-tbody').innerHTML =
      `<tr><td colspan="7" style="color:#dc2626;font-weight:700;padding:20px;">⛔ ${err.message}</td></tr>`;
    mostrarToast(err.message, 'error');
  }
}

document.getElementById('btn-verificar-hash').addEventListener('click', async () => {
  try {
    const res = await ApiService.verificarIntegridade();
    const alertBox = document.getElementById('forensic-alert');
    alertBox.classList.remove('hidden', 'forensic-ok', 'forensic-fail');

    if (res.integro) {
      alertBox.classList.add('forensic-ok');
      alertBox.textContent = `✅ AUDITORIA FORENSE CONCLUÍDA: Todos os ${res.total_registros_auditados} blocos da trilha estão matematicamente íntegros (SHA-256).`;
      atualizarStatusCadeiaTopbar(true);
    } else {
      alertBox.classList.add('forensic-fail');
      alertBox.textContent = `🚨 VIOLAÇÃO DE INTEGRIDADE DETECTADA! ${res.falhas[0].motivo} (Registro #${res.falhas[0].id})`;
      atualizarStatusCadeiaTopbar(false);
    }
    await carregarConsoleDPO();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});

document.getElementById('btn-simular-ataque').addEventListener('click', async () => {
  try {
    const res = await ApiService.simularAdulteracao();
    mostrarToast(res.mensagem, 'error');
    await carregarConsoleDPO();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});

document.getElementById('btn-exportar-csv').addEventListener('click', () => {
  if (!logsCache.length) return mostrarToast('Nenhum log disponível para exportação.', 'error');

  const cabecalho = 'ID;Timestamp_UTC;Usuario;Perfil;Acao;Protocolo;Detalhes;Hash_Atual\n';
  const linhas = logsCache
    .map(l => `${l.id};${l.timestamp_utc};${l.usuario_email};${l.perfil_rbac};${l.acao};${l.protocolo_alvo};"${l.detalhes_evento}";${l.hash_atual}`)
    .join('\n');

  const blob = new Blob([cabecalho + linhas], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `trilha_auditoria_lgpd_${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
});

// Reset Demo
document.getElementById('btn-reset-demo').addEventListener('click', async () => {
  try {
    const res = await ApiService.resetarDemo();
    mostrarToast(res.mensagem);
    atualizarStatusCadeiaTopbar(true);

    const alertBox = document.getElementById('forensic-alert');
    if (document.getElementById('tab-dpo').classList.contains('active')) {
      alertBox.classList.remove('hidden', 'forensic-fail');
      alertBox.classList.add('forensic-ok');
      alertBox.textContent = `✅ AMBIENTE RESTAURADO: ${res.mensagem}`;
      await carregarConsoleDPO();
    } else {
      alertBox.classList.add('hidden');
    }

    await carregarGuias();
  } catch (err) {
    mostrarToast(err.message, 'error');
  }
});
// Inicialização
carregarGuias();
