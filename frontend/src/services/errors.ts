function field(error: unknown, name: string): unknown {
  return error && typeof error === 'object' ? (error as Record<string, unknown>)[name] : undefined;
}

export const errorCode = (error: unknown) => field(error, 'code');

export function explainError(error: unknown): string {
  const nested = field(error, 'error');
  const code = errorCode(error) ?? errorCode(nested);
  if (code === 4001 || code === 'ACTION_REJECTED') return 'Você rejeitou a solicitação na carteira. Nenhuma ação foi confirmada.';
  if (code === 'INSUFFICIENT_FUNDS') return 'Saldo insuficiente para a tarifa e o gas da transação.';
  if (code === 'TRANSACTION_REPLACED') return 'A transação foi substituída ou cancelada na carteira. Consulte o registro na rede.';
  const message = String(field(nested, 'reason') ?? field(error, 'reason') ?? field(error, 'message') ?? 'Não foi possível concluir a operação.');
  const contractMessages: Record<string, string> = {
    'Administrator only': 'Somente a carteira administradora pode alterar a habilitação de motoristas.',
    'Invalid state': 'O estado da corrida mudou. Atualize os dados antes de tentar novamente.',
    'Deadline reached': 'O prazo desta etapa venceu. A corrida já pode ser expirada.',
    'Deadline pending': 'O prazo ainda não venceu no último bloco da rede.',
    'Driver not enabled': 'Esta carteira não está habilitada para aceitar novas corridas.',
    'Passenger cannot accept': 'O passageiro não pode aceitar a própria corrida.',
    'Invalid boarding authorization': 'A autorização não corresponde a esta corrida, rede, motorista e prazo.',
    'Already settled': 'A corrida já foi liquidada. Atualize os dados para consultar o crédito.',
    'No credit': 'Não há crédito disponível para retirada nesta corrida.',
    'Unknown ride': 'Esta corrida não foi criada pela factory configurada.',
    'Beneficiary only': 'Somente a carteira beneficiária pode retirar esse crédito.',
  };
  for (const [key, text] of Object.entries(contractMessages)) if (message.includes(key)) return text;
  if (code === 'NETWORK_ERROR' || code === 'SERVER_ERROR' || code === 'TIMEOUT' || /failed to fetch|could not detect network|missing response/i.test(message)) {
    return 'Não foi possível consultar a rede. Confira o nó/RPC e tente atualizar os dados.';
  }
  // Never surface URLs, provider payloads or long wallet responses to the interface.
  return message.length < 230 && !/https?:|\{"|stack|requestBody/.test(message) ? message : 'A operação não pôde ser concluída. Confira a rede, o estado da corrida e tente atualizar os dados.';
}
