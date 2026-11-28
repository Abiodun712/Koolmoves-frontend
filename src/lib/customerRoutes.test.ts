import { describe, expect, it } from 'vitest';
import {
  AIR_PATH,
  DASHBOARD_PATH,
  EXCHANGE_PATH,
  SEA_PATH,
  customerNavActive,
  customerReturnPath,
  loginPathFor,
  postLoginDestination,
} from './customerRoutes';

describe('customer routes', () => {
  it('keeps Dashboard at /home and gives Exchange, Air, and Sea their own paths', () => {
    expect(DASHBOARD_PATH).toBe('/home');
    expect(EXCHANGE_PATH).toBe('/exchange');
    expect(AIR_PATH).toBe('/air');
    expect(SEA_PATH).toBe('/sea');
  });

  it('sends old exchange, air, and sea URLs to the same screens', () => {
    expect(customerReturnPath('/dashboard')).toBe('/exchange');
    expect(customerReturnPath('/air-freight')).toBe('/air');
    expect(customerReturnPath('/sea-freight')).toBe('/sea');
    expect(customerReturnPath('/exchange')).toBe('/exchange');
    expect(customerReturnPath('/home')).toBe('/home');
    expect(customerReturnPath('/profile')).toBe('/profile');
  });

  it('rejects external and unknown return paths', () => {
    expect(customerReturnPath('https://evil.example/exchange')).toBeNull();
    expect(customerReturnPath('//evil.example')).toBeNull();
    expect(customerReturnPath('/admin')).toBeNull();
    expect(customerReturnPath('/login')).toBeNull();
    expect(customerReturnPath('')).toBeNull();
    expect(customerReturnPath(null)).toBeNull();
  });

  it('lands customers on Dashboard and returns them to Exchange when that is where they were going', () => {
    expect(postLoginDestination('customer', null)).toBe('/home');
    expect(postLoginDestination('user', '/exchange')).toBe('/exchange');
    expect(postLoginDestination(null, '/dashboard')).toBe('/exchange');
    expect(postLoginDestination('customer', 'https://evil.example')).toBe('/home');
    expect(postLoginDestination('admin', '/exchange')).toBe('/admin');
    expect(loginPathFor('/dashboard')).toBe('/login?next=%2Fexchange');
    expect(loginPathFor('/admin')).toBe('/login');
  });

  it('highlights Dashboard, Exchange, Air, and Sea for their pages', () => {
    expect(customerNavActive('/home', '/home')).toBe(true);
    expect(customerNavActive('/home', '/profile')).toBe(true);
    expect(customerNavActive('/home', '/exchange')).toBe(false);
    expect(customerNavActive('/exchange', '/exchange')).toBe(true);
    expect(customerNavActive('/exchange', '/dashboard')).toBe(true);
    expect(customerNavActive('/air', '/air')).toBe(true);
    expect(customerNavActive('/air', '/air-freight')).toBe(true);
    expect(customerNavActive('/sea', '/sea')).toBe(true);
    expect(customerNavActive('/sea', '/sea-freight')).toBe(true);
    expect(customerNavActive('/air', '/sea')).toBe(false);
  });
});
