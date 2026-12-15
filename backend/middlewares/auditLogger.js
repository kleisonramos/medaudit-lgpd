 const crypto = require('crypto');
 const { get, all, run } = require('../database');

 const GENESIS_HASH = 'GENESIS_BLOCK_MEDAUDIT_LGPD_ANS_2026';

 function calcularHash({ id, timestamp_utc, usuario_email, acao, protocolo_alvo, detalhes_evento, hash_anterior }) {
   const payloadCanonico = `${id}|${timestamp_utc}|${usuario_email}|${acao}|${protocolo_alvo}|${detalhes_evento}|${hash_anterior}`;
   return crypto.createHash('sha256').update(payloadCanonico).digest('hex');
 }

 async function registrarLog({ usuario_email, perfil_rbac, acao, protocolo_alvo, detalhes_evento }) {
   const ultimoLog = await get('SELECT id, hash_atual FROM audit_logs ORDER BY id DESC LIMIT 1');
   const proximoId = ultimoLog ? ultimoLog.id + 1 : 1;
   const hashAnterior = ultimoLog ? ultimoLog.hash_atual : GENESIS_HASH;
   const timestampUtc = new Date().toISOString();

   const hashAtual = calcularHash({
     id: proximoId,
     timestamp_utc: timestampUtc,
     usuario_email,
     acao,
     protocolo_alvo,
     detalhes_evento,
     hash_anterior: hashAnterior
   });

   await run(
     `INSERT INTO audit_logs (timestamp_utc, usuario_email, perfil_rbac, acao, protocolo_alvo, detalhes_evento, hash_anterior, hash_atual)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
     [timestampUtc, usuario_email, perfil_rbac, acao, protocolo_alvo, detalhes_evento, hashAnterior, hashAtual]
   );

   return { id: proximoId, hash_atual: hashAtual };
 }

 async function verificarIntegridadeCadeia() {
   const logs = await all('SELECT * FROM audit_logs ORDER BY id ASC');
   const falhas = [];
   let hashEsperadoAnterior = GENESIS_HASH;

   for (const log of logs) {
     // 1. Verifica se o elo com o bloco anterior foi quebrado
     if (log.hash_anterior !== hashEsperadoAnterior) {
       falhas.push({
         id: log.id,
         motivo: 'Quebra de encadeamento (hash_anterior divergente do registro prévio).'
       });
     }

     // 2. Recalcula o hash atual com base nos dados armazenados
     const hashRecalculado = calcularHash({
       id: log.id,
       timestamp_utc: log.timestamp_utc,
       usuario_email: log.usuario_email,
       acao: log.acao,
       protocolo_alvo: log.protocolo_alvo,
       detalhes_evento: log.detalhes_evento,
       hash_anterior: log.hash_anterior
     });

     if (log.hash_atual !== hashRecalculado) {
       falhas.push({
         id: log.id,
         protocolo: log.protocolo_alvo,
         motivo: 'Violação de integridade: conteúdo do registro foi adulterado após a gravação.'
       });
     }

     hashEsperadoAnterior = log.hash_atual;
   }

   return {
     integro: falhas.length === 0,
     total_registros_auditados: logs.length,
     falhas
   };
 }

 module.exports = { registrarLog, verificarIntegridadeCadeia };
