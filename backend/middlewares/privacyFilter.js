 function mascararCPF(cpf) {
   const limpo = cpf.replace(/\D/g, '');
   if (limpo.length !== 11) return '***.***.***-**';
   return `***.${limpo.slice(3, 6)}.${limpo.slice(6, 9)}-**`;
 }

 function mascararCarteira(carteira) {
   if (!carteira || carteira.length < 8) return '****.****.****';
   return `${carteira.slice(0, 4)}.****.****-${carteira.slice(-2)}`;
 }

 function sanitizarGuiaParaListagem(guia) {
   return {
     ...guia,
     beneficiario_cpf: mascararCPF(guia.beneficiario_cpf),
     numero_carteira: mascararCarteira(guia.numero_carteira),
     cid10: '[PROTEGIDO LGPD]',
     dados_mascarados: true
   };
 }

 module.exports = { sanitizarGuiaParaListagem };
