/** Traduz erros comuns do Postgres */
export function errorMessage(e: { code?: string; message?: string } | null | undefined): string {
  switch (e?.code) {
    case '42501':
      return 'Você não tem permissão para esta operação.';
    case '23503':
      return 'Referência inválida: confira store_id e address_id (ou o registro está em uso).';
    case '23502':
      return 'Há um campo obrigatório vazio.';
    case '22001':
      return 'Algum texto excede o tamanho máximo do campo.';
    default:
      return e?.message ?? 'Erro inesperado.';
  }
}