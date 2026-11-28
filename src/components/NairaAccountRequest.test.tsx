import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NairaAccountSwitchPhase } from '../lib/exchangeNairaAccount';
import { NairaAccountRequest } from './NairaAccountRequest';

let root: Root | null = null;
let container: HTMLDivElement | null = null;

afterEach(async () => {
  if (root) {
    const mounted = root;
    await act(async () => mounted.unmount());
  }
  container?.remove();
  root = null;
  container = null;
});

async function render(
  phase: 'idle' | 'ready',
  onRequest = vi.fn(),
  options: { onRequestAnother?: () => void; switchPhase?: NairaAccountSwitchPhase } = {},
) {
  const onRequestAnother = options.onRequestAnother ?? vi.fn();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(
      <NairaAccountRequest
        phase={phase}
        account={phase === 'ready'
          ? { bankName: 'Shown Bank', accountName: 'KoolMovez Collections', accountNumber: '1111222233' }
          : null}
        onRequest={onRequest}
        onRequestAnother={onRequestAnother}
        switchPhase={options.switchPhase}
      />,
    );
  });
  return { onRequest, onRequestAnother };
}

async function clickTestId(id: string) {
  const button = container?.querySelector(`[data-testid="${id}"]`) as HTMLButtonElement;
  await act(async () => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

describe('NairaAccountRequest', () => {
  it('shows the request button and no account number until the customer asks', async () => {
    const { onRequest } = await render('idle');
    expect(container?.textContent).toContain('Request Naira account');
    expect(container?.textContent).toContain('Required before you submit');
    expect(container?.textContent).toContain('stay hidden');
    expect(container?.querySelector('#request-naira-account')).not.toBeNull();
    expect(container?.querySelector('[data-testid="naira-account-number"]')).toBeNull();
    expect(container?.querySelector('[data-testid="request-another-naira-account"]')).toBeNull();
    expect(container?.textContent).not.toContain('1111222233');
    const button = container?.querySelector('[data-testid="request-naira-account"]') as HTMLButtonElement;
    expect(button.type).toBe('button');
    await act(async () => {
      button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    expect(onRequest).toHaveBeenCalledOnce();
  });

  it('shows one account after it has been requested', async () => {
    await render('ready');
    expect(container?.querySelector('[data-testid="request-naira-account"]')).toBeNull();
    expect(container?.querySelector('[data-testid="request-another-naira-account"]')).not.toBeNull();
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).toContain('Shown Bank');
    expect(container?.textContent).toContain('KoolMovez Collections');
    expect(container?.textContent).not.toContain('9999888877');
  });

  it('does not switch until the customer confirms they have not already paid', async () => {
    const onRequestAnother = vi.fn();
    await render('ready', vi.fn(), { onRequestAnother });
    const requestAnother = container?.querySelector('[data-testid="request-another-naira-account"]') as HTMLButtonElement;
    expect(requestAnother.type).toBe('button');

    await clickTestId('request-another-naira-account');
    expect(container?.textContent).toContain('already paid the account on screen');
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(onRequestAnother).not.toHaveBeenCalled();

    const cancel = container?.querySelector('[data-testid="cancel-another-naira-account"]') as HTMLButtonElement;
    expect(cancel.type).toBe('button');
    await clickTestId('cancel-another-naira-account');
    expect(container?.querySelector('[data-testid="replace-naira-confirm"]')).toBeNull();
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(onRequestAnother).not.toHaveBeenCalled();
  });

  it('requests a different account only after confirmation', async () => {
    const onRequestAnother = vi.fn();
    await render('ready', vi.fn(), { onRequestAnother });
    await clickTestId('request-another-naira-account');
    const confirm = container?.querySelector('[data-testid="confirm-another-naira-account"]') as HTMLButtonElement;
    expect(confirm.type).toBe('button');
    await clickTestId('confirm-another-naira-account');
    expect(onRequestAnother).toHaveBeenCalledOnce();
  });

  it('keeps the current account and tells the customer to contact support when no other account exists', async () => {
    await render('ready', vi.fn(), { switchPhase: 'no_other' });
    expect(container?.querySelector('[data-testid="naira-account-number"]')?.textContent).toBe('1111222233');
    expect(container?.textContent).toContain('No other company Naira account is available');
    expect(container?.textContent).toContain('Contact support');
    expect(container?.textContent).toContain('This account is unchanged');
  });
});
