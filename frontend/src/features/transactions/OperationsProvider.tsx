import { createContext, useContext, useRef, useState, type ReactNode } from 'react';
import type { ContractReceipt, ContractTransaction } from 'ethers';
import { Check, Clock3, LoaderCircle, PenLine } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { ExplorerLink } from '../../components/ExplorerLink';
import { Notice } from '../../components/Notice';
import { explainError } from '../../services/errors';
import { MonitoringError, waitForConfirmation } from '../../services/confirmation';
import { useRuntime } from '../../app/RuntimeProvider';
import { useRides } from '../rides/RidesProvider';

interface Operation {
  title: string;
  description: string;
  details?: [string, string][];
  button: string;
  signature?: boolean;
  readOnly?: boolean;
  execute(): Promise<ContractTransaction | string>;
  onDone?(result: string | ContractReceipt): void;
}
type Phase = 'review' | 'approving' | 'submitted' | 'confirmed' | 'signed' | 'failed';
interface State { phase: Phase; hash?: string; error?: string; open: boolean }
interface Operations { busy: boolean; request(operation: Operation): void }
const Context = createContext<Operations | null>(null);

export function OperationsProvider({ children }: { children: ReactNode }) {
  const { refresh } = useRides();
  const { gateway } = useRuntime();
  const job = useRef<Operation | null>(null);
  const executing = useRef(false);
  const [state, setState] = useState<State | null>(null);
  const busy = state?.phase === 'approving' || state?.phase === 'submitted';

  const confirm = async () => {
    if (executing.current || !job.current || job.current.readOnly) return;
    const operation = job.current;
    executing.current = true;
    let hash: string | undefined;
    setState({ phase: 'approving', open: true });
    try {
      const startBlock = !operation.signature && gateway ? await gateway.provider.getBlockNumber() : 0;
      const result = await operation.execute();
      if (typeof result === 'string') {
        operation.onDone?.(result);
        setState({ phase: 'signed', open: true });
      } else {
        hash = result.hash;
        setState({ phase: 'submitted', hash, open: true });
        if (!gateway) throw new Error('O RPC de acompanhamento não está configurado.');
        const receipt = await waitForConfirmation(gateway.provider, result, startBlock);
        hash = receipt.transactionHash;
        await refresh();
        operation.onDone?.(receipt);
        setState({ phase: 'confirmed', hash, open: true });
      }
    } catch (error) {
      if (error instanceof MonitoringError) hash = error.transactionHash;
      setState({ phase: 'failed', hash, error: explainError(error), open: true });
      void refresh();
    } finally { executing.current = false; }
  };

  const close = () => { if (state?.phase !== 'approving') setState((current) => current ? { ...current, open: false } : null); };
  const title = state?.phase === 'review' ? job.current?.title || 'Revisar operação' :
    state?.phase === 'confirmed' ? 'Operação confirmada.' : state?.phase === 'signed' ? 'Embarque autorizado.' :
    state?.phase === 'failed' ? 'Operação não confirmada.' : 'Acompanhe seu corre.';

  return <Context.Provider value={{ busy, request(operation) {
    if (executing.current) return;
    job.current = operation;
    setState({ phase: 'review', open: true });
  } }}>
    {children}
    {busy && !state?.open && <button className="pending-banner" onClick={() => setState((current) => current ? { ...current, open: true } : null)}><LoaderCircle size={18} className="spin" /> Transação em andamento · acompanhar</button>}
    <Modal open={Boolean(state?.open)} title="operação" onClose={close} locked={state?.phase === 'approving'}>
      <div className="modal__body operation">
        {state?.phase === 'confirmed' || state?.phase === 'signed' ? <span className="operation__mark">{state.phase === 'signed' ? <PenLine /> : <Check />}</span> : null}
        {busy && <LoaderCircle className="spin operation__spinner" size={30} />}
        <div className="eyebrow">{job.current?.signature ? 'ASSINATURA SEM GAS' : 'TRANSAÇÃO NA REDE DE TESTE'}</div>
        <h2>{title}</h2>
        {state?.phase === 'review' && <>
          <p>{job.current?.description}</p>
          {job.current?.readOnly && <Notice>Prévia visual: nenhuma transação será enviada. Configure uma implantação para usar sua carteira.</Notice>}
          {job.current?.details && <dl className="summary">{job.current.details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
          <p className="muted">{job.current?.signature ? 'Confira a rede, a corrida, o motorista e o prazo na carteira.' : 'A carteira mostrará a estimativa de gas antes de você aprovar. O gas é pago separadamente.'}</p>
          <div className="button-row"><button className="button button--secondary" onClick={close}>Voltar</button><button className="button" disabled={job.current?.readOnly} onClick={() => void confirm()}>{job.current?.button}</button></div>
        </>}
        {busy && <ol className="operation__steps">
          <li className="is-current">{state?.phase === 'approving' ? 'Aguardando sua aprovação na carteira' : 'Aprovação recebida e transação enviada'}</li>
          <li>{state?.phase === 'submitted' ? 'Aguardando inclusão e uma confirmação' : 'Envio e confirmação na rede'}</li>
          <li>Nova leitura do estado dos contratos</li>
        </ol>}
        {state?.phase === 'confirmed' && <p>Uma confirmação recebida. Consulte os dados atualizados e o registro da transação. A inclusão ainda pode ser afetada por reorganizações da rede.</p>}
        {state?.phase === 'signed' && <p>A assinatura está disponível no detalhe da corrida. Copie e entregue ao motorista para registrar o início.</p>}
        {state?.phase === 'failed' && <Notice error>{state.error}{state.hash && ' A transação já foi enviada: confira seu registro e atualize os dados antes de tentar novamente.'}</Notice>}
        {state?.hash && <div className="operation__hash"><Clock3 size={17} /><ExplorerLink type="tx" value={state.hash} label="Registro da transação" /></div>}
        {state && ['confirmed', 'signed', 'failed'].includes(state.phase) && <button className="button full" onClick={close}>Voltar para o Corres</button>}
      </div>
    </Modal>
  </Context.Provider>;
}

export function useOperations() {
  const context = useContext(Context);
  if (!context) throw new Error('OperationsProvider ausente.');
  return context;
}
