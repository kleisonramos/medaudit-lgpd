const { DatabaseSync } = require('node:sqlite');
const path = require('path');

const dbPath = path.resolve(__dirname, 'medaudit.db');
const db = new DatabaseSync(dbPath);

const run = async (sql, params = []) => {
  const stmt = db.prepare(sql);
  const info = stmt.run(...params);
  return { id: Number(info.lastInsertRowid), changes: info.changes };
};

const get = async (sql, params = []) => {
  const stmt = db.prepare(sql);
  return stmt.get(...params);
};

const all = async (sql, params = []) => {
  const stmt = db.prepare(sql);
  return stmt.all(...params);
};

async function initDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS guias_medicas (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      protocolo_ans TEXT UNIQUE NOT NULL,
      beneficiario_nome TEXT NOT NULL,
      beneficiario_cpf TEXT NOT NULL,
      numero_carteira TEXT NOT NULL,
      codigo_tuss TEXT NOT NULL,
      descricao_procedimento TEXT NOT NULL,
      cid10 TEXT NOT NULL,
      carater_atendimento TEXT NOT NULL CHECK(carater_atendimento IN ('ELETIVA', 'URGENCIA')),
      sla_horas INTEGER NOT NULL,
      base_legal_lgpd TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDENTE' CHECK(status IN ('PENDENTE', 'AUTORIZADA', 'GLOSADA')),
      codigo_glosa_tiss TEXT,
      parecer_auditor TEXT,
      criado_por TEXT NOT NULL,
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp_utc TEXT NOT NULL,
      usuario_email TEXT NOT NULL,
      perfil_rbac TEXT NOT NULL,
      acao TEXT NOT NULL,
      protocolo_alvo TEXT NOT NULL,
      detalhes_evento TEXT NOT NULL,
      hash_anterior TEXT NOT NULL,
      hash_atual TEXT NOT NULL
    )
  `);
}

module.exports = { db, run, get, all, initDatabase };
