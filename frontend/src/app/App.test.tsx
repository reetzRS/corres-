import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

describe('Read-only visual preview', () => {
  it('preserves the shared catalog, allows review and prevents fake transactions', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('null', { headers: { 'Content-Type': 'application/json' } })));
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(/Dados de exemplo · sem transações/);
    expect(screen.getByRole('heading', { name: 'Seu trajeto. Suas regras.' })).toBeInTheDocument();
    expect(within(screen.getByLabelText('De onde você sai?')).getByRole('option', { name: 'Campus · Zona 2' })).toBeInTheDocument();
    expect(within(screen.getByLabelText('Onde quer chegar?')).getByRole('option', { name: 'Parque · Zona 4' })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Onde quer chegar?'), '1');
    expect(screen.getByText('Origem e destino são a mesma zona. Você pode continuar.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/Sua oferta pela corrida/));
    await user.type(screen.getByLabelText(/Sua oferta pela corrida/), '0,000000000000000001');
    await user.click(screen.getByRole('button', { name: 'Revisar solicitação' }));
    const dialog = screen.getByRole('dialog', { name: 'operação' });
    expect(within(dialog).getByRole('button', { name: 'Depositar e criar corrida' })).toBeDisabled();
    expect(within(dialog).getByText('0,000000000000000001 ETH de teste')).toBeInTheDocument();
  });

  it('explains invalid fares instead of opening a transaction review', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('null')));
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText(/Dados de exemplo · sem transações/);
    await user.clear(screen.getByLabelText(/Sua oferta pela corrida/));
    await user.type(screen.getByLabelText(/Sua oferta pela corrida/), '0');
    await user.click(screen.getByRole('button', { name: 'Revisar solicitação' }));
    expect(screen.getByRole('alert')).toHaveTextContent('A tarifa deve ser maior que zero.');
    expect(screen.queryByRole('dialog', { name: 'operação' })).not.toBeInTheDocument();
  });
});
