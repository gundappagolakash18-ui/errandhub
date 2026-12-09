import { ErrandStatus } from '../types';

export type PaymentMode = 'deferred_no_payment' | 'gateway';

export interface PaymentConfig {
  integrationEnabled: boolean;
  mode: PaymentMode;
  provider: string | null;
  initialErrandStatus: ErrandStatus;
}

/**
 * Isolated payment-mode configuration.
 *
 * Temporary No-Payment Workflow (Development):
 * When no payment gateway (e.g. Razorpay) is configured, errands skip
 * `awaiting_payment` and enter `searching_worker` immediately upon creation.
 *
 * Future Payment Gateway Integration:
 * Set ENABLE_PAYMENT_GATEWAY=true along with PAYMENT_PROVIDER_KEY and
 * PAYMENT_PROVIDER_SECRET to require payment confirmation (`awaiting_payment`)
 * before transitioning errands to `searching_worker`.
 */
export const getPaymentConfig = (): PaymentConfig => {
  const hasProviderCredentials = Boolean(
    process.env.PAYMENT_PROVIDER_KEY?.trim() &&
      process.env.PAYMENT_PROVIDER_SECRET?.trim()
  );
  const explicitlyEnabled = process.env.ENABLE_PAYMENT_GATEWAY === 'true';
  const integrationEnabled = hasProviderCredentials && explicitlyEnabled;

  return {
    integrationEnabled,
    mode: integrationEnabled ? 'gateway' : 'deferred_no_payment',
    provider: integrationEnabled ? (process.env.PAYMENT_PROVIDER_NAME || 'razorpay') : null,
    initialErrandStatus: integrationEnabled ? 'awaiting_payment' : 'searching_worker',
  };
};

export const getErrandPaymentSummary = (errand: {
  estimated_expenses: string | number;
  initial_service_fee?: string | number;
  current_service_fee: string | number;
  customer_platform_fee: string | number;
  payment_mode?: string | null;
}) => {
  const config = getPaymentConfig();
  const mode = (errand.payment_mode as PaymentMode) || config.mode;
  const estimatedExpenses = parseFloat(String(errand.estimated_expenses || 0));
  const serviceFee = parseFloat(String(errand.current_service_fee || 0));
  const platformFee = parseFloat(String(errand.customer_platform_fee || 0));

  return {
    payment_integrated: config.integrationEnabled,
    payment_mode: mode,
    payment_status: config.integrationEnabled ? 'pending' : 'not_integrated',
    payment_note: config.integrationEnabled
      ? 'Payment gateway active'
      : 'Payment gateway not yet integrated (temporary no-payment development mode).',
    estimated_expenses: estimatedExpenses,
    worker_service_fee: serviceFee,
    customer_platform_fee: platformFee,
    total_estimated: estimatedExpenses + serviceFee + platformFee,
  };
};
