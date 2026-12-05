import { INDICATIVE_RATE_NOTE } from '../../src/lib/publishedExchangeRate.js';

export const MENU_INTRO = [
  'KoolMovez',
  'Exchange Naira for RMB, and move goods from China to Nigeria by Air or Sea, on the KoolMovez website.',
  'The topics below have a fixed answer. This chat does not quote a live rate, approve a payment, or accept photos or receipts.',
].join('\n');

export const SUPPORT_OPENED = [
  'A person on the KoolMovez team can read the next message you send in this chat.',
  'Sending it does not approve a payment or change a request.',
  'Exchange, freight, packing, and clearing costs stay on the website.',
].join('\n');

export const SUPPORT_ALREADY =
  'You already have an open support request. Your next message is added to that request. It does not approve a payment.';

export const SUPPORT_SAVED =
  'Your message is in the support inbox for a person to review. It is not an approval, and this chat has not delivered a reply.';

export const SUPPORT_NOT_A_TICKET =
  'That message was not sent to support. Tap Talk to support first if you want a person to read it.';

export const TEXT_ONLY = 'Send a text message. This chat does not read photos, files, or payment receipts.';

const FAQ_LINK = ['Open Koolmovez here:', 'https://t.me/KoolmovezBot?startapp'].join('\n');

export const FAQ_EXCHANGE = [
  'Exchange Naira to RMB',
  'Exchange Naira for RMB through your KoolMovez account. An exchange does not ship your goods unless you also choose Air Freight or Sea Freight.',
  '',
  '1. Create a KoolMovez account. You get a KM ID.',
  '2. Open Exchange and enter the RMB amount. The Naira total uses the rate locked when you create that request. A rate on the website or in the Telegram channel is indicative only.',
  '3. Request the Naira account for this exchange. Transfer the Naira total to the account shown on the form, then upload proof of payment.',
  '4. Choose how you want to receive RMB: bank account, Alipay, or WeChat, and enter the details that method asks for.',
  '5. Submit the request and follow it from My Requests in your account.',
  '',
  'The Naira account is shown in your account after you request it. This chat does not quote a rate, approve a payment, or accept photos or receipts.',
  '',
  FAQ_LINK,
].join('\n');

export const FAQ_SHIP = [
  'Ship goods (Air or Sea)',
  'Move goods from China to Nigeria by Air Freight or Sea Freight. Paying for a Naira to RMB exchange does not by itself create a shipment.',
  '',
  '1. Create a KoolMovez account and receive your KM ID.',
  '2. Give your supplier the China warehouse address shown in your account. Air goods go to the air warehouse (CN-AIR). Sea goods go to the sea warehouse (CN-SEA).',
  '3. After the goods are recorded, select them in your account, choose a Nigeria pickup warehouse, and request packing.',
  '4. When the shipment is finalized, the Nigeria pickup address is shown in your account. You collect the goods there.',
  '',
  'Air Freight is weight-based and is for goods where time matters. Sea Freight is CBM-based and is for larger or less urgent shipments. This chat does not quote a freight price, a transit time, or book a shipment.',
  '',
  FAQ_LINK,
].join('\n');

export const FAQ_RATE = [
  'Latest rate',
  'The latest published rate is in the most recent post in the KoolMovez Telegram channel, and on the KoolMovez website.',
  '',
  'That rate is indicative. The rate you pay is locked when you create an exchange request inside your account. This chat does not quote a live rate.',
  '',
  FAQ_LINK,
].join('\n');

export const FAQ_TRACK = [
  'Track my request',
  'This chat cannot look up a request.',
  '',
  'Sign in to your KoolMovez account. Exchange requests are in My Requests. Shipment status is on Air Freight and Sea Freight.',
  '',
  FAQ_LINK,
].join('\n');

export const MENU_BUTTONS = [
  { text: 'Exchange Naira to RMB', callback_data: 'exchange' },
  { text: 'Ship goods (Air or Sea)', callback_data: 'ship' },
  { text: 'Latest rate', callback_data: 'rate' },
  { text: 'Track my request', callback_data: 'track' },
  { text: 'Talk to support', callback_data: 'support' },
] as const;

export type MenuCallback = (typeof MENU_BUTTONS)[number]['callback_data'];
export type CallbackName = MenuCallback | 'logistics';

const FAQ_TEXT: Record<Exclude<CallbackName, 'support'>, string> = {
  exchange: FAQ_EXCHANGE,
  ship: FAQ_SHIP,
  rate: FAQ_RATE,
  track: FAQ_TRACK,
  logistics: FAQ_SHIP,
};

export function faqAnswer(data: CallbackName): string | null {
  if (data === 'support') return null;
  return FAQ_TEXT[data];
}

export const RATE_POST_FOOTER = [
  'To exchange Naira to RMB, or for Goods shipping...',
  'Open Koolmovez here:',
  'https://t.me/KoolmovezBot?startapp',
  '',
  'To ask a question, report an issue, or get guidance...',
  'Click here:',
  'https://t.me/KoolmovezBot',
].join('\n');

export function broadcastBody(rateLine: string): string {
  return [
    'KoolMovez published rate',
    rateLine,
    INDICATIVE_RATE_NOTE,
    '',
    RATE_POST_FOOTER,
  ].join('\n');
}

export function exchangeAlert(siteUrl: string, reference: string, status: string): string {
  const heading = status === 'pending' ? 'New exchange request' : 'Exchange request';
  return [
    heading,
    `Ref: ${reference}`,
    'Type: exchange',
    `Status: ${status}`,
    `Admin: ${siteUrl}/admin`,
  ].join('\n');
}

export function supportAlert(siteUrl: string, reference: string, status: string): string {
  const heading = status === 'open' ? 'New support request' : 'Support request';
  return [
    heading,
    `Ref: ${reference}`,
    'Type: support',
    `Status: ${status}`,
    `Admin: ${siteUrl}/admin/telegram`,
  ].join('\n');
}

export function registrationAlert(siteUrl: string, kmId: string): string {
  return [
    'New registration',
    `Ref: ${kmId}`,
    'Type: registration',
    'Status: verified',
    `Admin: ${siteUrl}/admin/registrations`,
  ].join('\n');
}

export function logisticsAlert(
  siteUrl: string,
  reference: string,
  status: string,
  freightType: string,
): string {
  const heading = status === 'pending_packing' ? 'New logistics request' : 'Logistics request';
  return [
    heading,
    `Ref: ${reference}`,
    'Type: logistics',
    `Mode: ${freightType}`,
    `Status: ${status}`,
    `Admin: ${siteUrl}/admin/shipping-requests`,
  ].join('\n');
}

export function menuKeyboard(): { inline_keyboard: Array<Array<{ text: string; callback_data: string }>> } {
  return {
    inline_keyboard: MENU_BUTTONS.map((button) => [
      { text: button.text, callback_data: button.callback_data },
    ]),
  };
}
