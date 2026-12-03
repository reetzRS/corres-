import { test, expect, type Page } from '@playwright/test';
import { Contract, providers } from 'ethers';
import rideAbi from '../../shared/abi/Ride.json' with { type: 'json' };
import { installWallet, rpc, rpcUrl } from './wallet';

let snapshot: string;
test.beforeEach(async () => { snapshot = await rpc('evm_snapshot'); });
test.afterEach(async () => { await rpc('evm_revert', [snapshot]); });

async function connect(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Conectar carteira', exact: true }).click();
  await page.getByRole('button', { name: 'Conectar carteira Ethereum' }).click();
  await page.getByRole('button', { name: 'Continuar no corrES' }).click();
}

async function confirm(page: Page, button: string) {
  const modal = page.getByRole('dialog', { name: 'operação', exact: true });
  await modal.getByRole('button', { name: button, exact: true }).click();
  await expect(modal.getByRole('heading', { name: 'Operação confirmada.', exact: true })).toBeVisible();
  await modal.getByRole('button', { name: 'Voltar para o corrES' }).click();
}

async function createRide(page: Page) {
  await page.goto('/#pedir');
  await expect(page.getByRole('button', { name: 'Revisar solicitação' })).toBeEnabled();
  await page.getByLabel('Sua oferta pela corrida').fill('0.0001');
  await page.getByRole('button', { name: 'Revisar solicitação' }).click();
  await confirm(page, 'Depositar e criar corrida');
  await page.getByRole('button', { name: /Ver corrida/ }).first().click();
}

test('reference layout, preview review and responsive pages', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto('/?demo=1');
  await expect(page).toHaveTitle('corrES — seu trajeto, suas regras');
  await expect(page.getByRole('banner').getByRole('link', { name: 'corrES, início' })).toHaveText('corrES');
  await expect(page.getByRole('heading', { name: 'Seu trajeto. Suas regras.' })).toBeVisible();
  await expect(page.getByText('Dados de exemplo · sem transações')).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: '/tmp/corres-frontend-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Revisar solicitação' }).click();
  await expect(page.getByRole('button', { name: 'Depositar e criar corrida' })).toBeDisabled();
  await page.getByRole('button', { name: 'Voltar', exact: true }).click();
  await page.setViewportSize({ width: 360, height: 900 });
  await page.screenshot({ path: '/tmp/corres-frontend-mobile.png', fullPage: true });
  for (const route of ['pedir', 'ofertas', 'minhas', 'ajuda']) {
    await page.goto(`/?demo=1#${route}`);
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
  await page.goto('/?demo=1#minhas');
  await page.getByRole('button', { name: /Ver corrida/ }).first().click();
  await expect(page.getByRole('dialog', { name: 'detalhe da corrida' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('driver starts directly and two wallets complete and withdraw with automatic event reconciliation', async ({ browser }) => {
  const passengerContext = await browser.newContext();
  const driverContext = await browser.newContext();
  try {
    await installWallet(passengerContext, 2);
    await installWallet(driverContext, 1);
    const passenger = await passengerContext.newPage();
    const driver = await driverContext.newPage();
    await passenger.goto('/');
    await connect(passenger);
    await driver.goto('/#ofertas');
    await connect(driver);
    await createRide(passenger);
    const passengerDetail = passenger.getByRole('dialog', { name: 'detalhe da corrida' });
    await expect(driver.getByTestId('ride-row')).toHaveCount(1);
    await driver.getByRole('button', { name: /Ver corrida/ }).click();
    const driverDetail = driver.getByRole('dialog', { name: 'detalhe da corrida' });
    await driverDetail.getByRole('button', { name: 'Aceitar corrida' }).click();
    await confirm(driver, 'Confirmar aceite');
    await expect(passengerDetail.getByText('Aceita', { exact: true })).toBeVisible();
    await expect(passengerDetail.getByRole('button', { name: 'Autorizar embarque' })).toHaveCount(0);
    await expect(driverDetail.getByRole('textbox')).toHaveCount(0);
    await expect(driverDetail.getByRole('button', { name: 'Iniciar corrida' })).toBeEnabled();
    await driverDetail.getByRole('button', { name: 'Iniciar corrida' }).click();
    await confirm(driver, 'Registrar início');
    await expect(passengerDetail.getByText('Em andamento', { exact: true })).toBeVisible();
    await passengerDetail.getByRole('button', { name: 'Concluir corrida' }).click();
    await confirm(passenger, 'Confirmar conclusão');
    await driverDetail.getByRole('button', { name: 'Retirar crédito' }).click();
    await confirm(driver, 'Confirmar retirada');
    await expect(driverDetail.getByText('Retirado', { exact: true })).toBeVisible();
    await driver.reload();
    // Reconstruct the complete history after reload, using only chain data and eth_accounts.
    await driver.getByRole('button', { name: 'Fechar detalhe da corrida' }).click();
    await driver.goto(driver.url().split('#')[0] + '#minhas');
    await driver.getByRole('button', { name: /Ver corrida/ }).click();
    await expect(driver.getByText('Crédito retirado', { exact: true })).toBeVisible();
  } finally { await passengerContext.close(); await driverContext.close(); }
});

test('cancellation, factory expiration, refund and account/network changes', async ({ browser }) => {
  const context = await browser.newContext();
  try {
    await installWallet(context, 2);
    const page = await context.newPage();
    await page.goto('/');
    await connect(page);
    await createRide(page);
    let detail = page.getByRole('dialog', { name: 'detalhe da corrida' });
    await detail.getByRole('button', { name: 'Cancelar corrida' }).click();
    await confirm(page, 'Confirmar cancelamento');
    await detail.getByRole('button', { name: 'Retirar crédito' }).click();
    await confirm(page, 'Confirmar retirada');
    await detail.getByRole('button', { name: 'Fechar detalhe da corrida' }).click();
    await createRide(page);
    detail = page.getByRole('dialog', { name: 'detalhe da corrida' });
    const address = new URL(page.url()).hash.split('/')[1];
    const provider = new providers.JsonRpcProvider(rpcUrl);
    const contract = new Contract(address, rideAbi, provider);
    await rpc('evm_setNextBlockTimestamp', [(await contract.deadline()).toNumber()]);
    await rpc('evm_mine');
    await detail.getByRole('button', { name: 'Expirar pela factory' }).click();
    await confirm(page, 'Confirmar expiração');
    const manifest = await (await fetch('http://127.0.0.1:4173/deployment.json')).json();
    const block = await provider.getBlockWithTransactions('latest');
    expect(block.transactions[0].to).toBe(manifest.factoryAddress);
    await detail.getByRole('button', { name: 'Retirar crédito' }).click();
    await confirm(page, 'Confirmar retirada');
    await expect(detail.getByText('Retirado', { exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Fechar detalhe da corrida' }).click();
    await page.evaluate(() => (window as unknown as { __testWallet: { network(id: string): void } }).__testWallet.network('0x1'));
    await expect(page.getByText('Sua carteira está em outra rede. Você pode consultar as corridas, mas as transações estão bloqueadas.')).toBeVisible();
    await page.evaluate(() => (window as unknown as { __testWallet: { select(index: number): void } }).__testWallet.select(4));
    await page.goto('/#minhas');
    await expect(page.getByRole('heading', { name: 'Nenhum corre por aqui.' })).toBeVisible();
  } finally { await context.close(); }
});

test('a wallet network change cannot strand confirmation of an already submitted transaction', async ({ browser }) => {
  const context = await browser.newContext();
  try {
    await installWallet(context, 2);
    const page = await context.newPage();
    await page.goto('/');
    await connect(page);
    await expect(page.getByRole('button', { name: 'Revisar solicitação' })).toBeEnabled();
    await page.getByRole('button', { name: 'Revisar solicitação' }).click();
    await rpc('evm_setAutomine', [false]);
    const modal = page.getByRole('dialog', { name: 'operação' });
    await modal.getByRole('button', { name: 'Depositar e criar corrida' }).click();
    await expect(modal.getByText('Aprovação recebida e transação enviada')).toBeVisible();
    await page.evaluate(() => (window as unknown as { __testWallet: { network(id: string): void } }).__testWallet.network('0x1'));
    await rpc('evm_mine');
    await rpc('evm_setAutomine', [true]);
    await expect(modal.getByRole('heading', { name: 'Operação confirmada.', exact: true })).toBeVisible();
    await modal.getByRole('button', { name: 'Voltar para o corrES' }).click();
    await expect(page.getByText('Sua carteira está em outra rede. Você pode consultar as corridas, mas as transações estão bloqueadas.')).toBeVisible();
  } finally { await rpc('evm_setAutomine', [true]); await context.close(); }
});

test('administrator enables and revokes drivers through the UI without changing the factory or environment', async ({ browser }) => {
  const adminContext = await browser.newContext();
  const visitorContext = await browser.newContext();
  const passengerContext = await browser.newContext();
  try {
    await installWallet(adminContext, 0);
    await installWallet(visitorContext, 4);
    await installWallet(passengerContext, 2);
    const accounts: string[] = await rpc('eth_accounts');
    const provider = new providers.JsonRpcProvider(rpcUrl);
    const visitorAddress = await provider.getSigner(4).getAddress();
    const administrator = await adminContext.newPage();
    const visitor = await visitorContext.newPage();
    const passenger = await passengerContext.newPage();
    await administrator.goto('/');
    await connect(administrator);
    await visitor.goto('/');
    await connect(visitor);
    await visitor.getByRole('banner').getByRole('button').click();
    const visitorWallet = visitor.getByRole('dialog', { name: 'carteira', exact: true });
    await visitorWallet.getByText('Quero ser motorista', { exact: true }).click();
    await expect(visitorWallet.getByLabel('Seu endereço para solicitar habilitação')).toHaveValue(visitorAddress);
    await expect(visitorWallet.getByRole('region', { name: 'Administração de motoristas' })).toHaveCount(0);

    await administrator.getByRole('banner').getByRole('button').click();
    const adminWallet = administrator.getByRole('dialog', { name: 'carteira', exact: true });
    const panel = adminWallet.getByRole('region', { name: 'Administração de motoristas' });
    await administrator.setViewportSize({ width: 360, height: 900 });
    expect(await administrator.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await administrator.screenshot({ path: '/tmp/corres-driver-admin-mobile.png', fullPage: true });
    await administrator.setViewportSize({ width: 1280, height: 900 });
    await panel.getByLabel('Endereço da carteira do motorista').fill(`0x${'0'.repeat(40)}`);
    await panel.getByRole('button', { name: 'Revisar habilitação' }).click();
    await expect(panel.getByRole('alert')).toContainText('endereço Ethereum válido');
    await panel.getByLabel('Endereço da carteira do motorista').fill(accounts[4]);
    await panel.getByRole('button', { name: 'Revisar habilitação' }).click();
    await confirm(administrator, 'Confirmar habilitação');
    await expect(visitorWallet.getByText('Habilitado', { exact: true })).toBeVisible();
    await expect(visitorWallet.getByText('Sua carteira está habilitada para aceitar corridas de outros passageiros.')).toBeVisible();
    await visitorWallet.getByRole('button', { name: 'Continuar no corrES' }).click();

    await passenger.goto('/');
    await connect(passenger);
    await createRide(passenger);
    await visitor.goto('/#ofertas');
    await visitor.getByRole('button', { name: 'Posso aceitar' }).click();
    await visitor.getByRole('button', { name: /Ver corrida/ }).click();
    const ride = visitor.getByRole('dialog', { name: 'detalhe da corrida' });
    await ride.getByRole('button', { name: 'Aceitar corrida' }).click();
    await confirm(visitor, 'Confirmar aceite');

    await panel.getByLabel('Permissão do motorista').selectOption('revoke');
    await panel.getByRole('button', { name: 'Revisar revogação' }).click();
    await confirm(administrator, 'Confirmar revogação');
    await expect(ride.getByRole('button', { name: 'Cancelar corrida' })).toBeEnabled();
    const manifest = await (await fetch('http://127.0.0.1:4173/deployment.json')).json();
    const factory = new Contract(manifest.factoryAddress, manifest.factoryAbi, provider);
    await expect.poll(() => factory.isDriver(accounts[4])).toBe(false);
    const nonce = await provider.getTransactionCount(accounts[0]);
    await panel.getByRole('button', { name: 'Revisar revogação' }).click();
    await expect(panel.getByText('A carteira já está sem habilitação. Nenhuma transação é necessária.')).toBeVisible();
    expect(await provider.getTransactionCount(accounts[0])).toBe(nonce);

    await ride.getByRole('button', { name: 'Cancelar corrida' }).click();
    await confirm(visitor, 'Confirmar cancelamento');
    await passenger.getByRole('dialog', { name: 'detalhe da corrida' }).getByRole('button', { name: 'Retirar crédito' }).click();
    await confirm(passenger, 'Confirmar retirada');
  } finally { await adminContext.close(); await visitorContext.close(); await passengerContext.close(); }
});

test('previous contracts remain available for cancellation and withdrawal without exposing the old code flow', async ({ browser }) => {
  const context = await browser.newContext();
  try {
    await installWallet(context, 1);
    const page = await context.newPage();
    const history = await (await fetch('http://127.0.0.1:4173/deployment-history.json')).json();
    const legacy = history.find((entry: { protocolSchemaVersion: number }) => entry.protocolSchemaVersion === 1);
    await page.goto('/#ajuda');
    await page.getByRole('region', { name: 'Corridas de contratos anteriores' }).getByRole('link').click();
    await expect(page).toHaveURL(new RegExp(`factory=${legacy.factoryAddress}`));
    await connect(page);
    await expect(page.getByText(/Você está consultando corridas do contrato antigo/)).toBeVisible();
    await page.getByRole('button', { name: /Ver corrida/ }).click();
    const detail = page.getByRole('dialog', { name: 'detalhe da corrida' });
    await expect(detail.getByRole('button', { name: 'Iniciar corrida' })).toHaveCount(0);
    await expect(detail.getByRole('textbox')).toHaveCount(0);
    await detail.getByRole('button', { name: 'Cancelar corrida' }).click();
    await confirm(page, 'Confirmar cancelamento');
    await page.evaluate(() => (window as unknown as { __testWallet: { select(index: number): void } }).__testWallet.select(2));
    await detail.getByRole('button', { name: 'Retirar crédito' }).click();
    await confirm(page, 'Confirmar retirada');
    await expect(detail.getByText('Retirado', { exact: true })).toBeVisible();
    await detail.getByRole('button', { name: 'Fechar detalhe da corrida' }).click();
    await page.goto(`/?factory=${legacy.factoryAddress}#pedir`);
    await expect(page.getByRole('button', { name: 'Revisar solicitação' })).toBeDisabled();
  } finally { await context.close(); }
});
