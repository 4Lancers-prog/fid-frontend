import { api } from '../lib/api';
import type { User } from '../types';

export async function fetchMe(): Promise<User> {
  const res = await api.get('/auth/me');
  return res.data.data.user;
}

export interface RegistrationQr {
  active: boolean;
  qrImage?: string;
  upiId?: string;
  businessName?: string;
  instructions?: string;
  registrationFeeRupees?: number;
}

export async function getRegistrationQr(): Promise<RegistrationQr> {
  return (await api.get('/auth/registration-qr')).data.data;
}

export interface RegDoc { label?: string; fileName: string; mimeType?: string; data: string }

export async function registerAccount(input: {
  name: string;
  email: string;
  mobile: string;
  password: string;
  paymentUtr?: string;
  paymentAmountRupees?: number;
  paymentProof?: string;
  documents?: RegDoc[];
}): Promise<void> {
  await api.post('/auth/register-request', input);
}

// A rejected applicant corrects their details and resubmits. They authenticate with their
// existing email + password; the original registration payment is reused (no new charge).
export async function resubmitRegistration(input: {
  email: string;
  password: string;
  name: string;
  mobile: string;
  paymentUtr?: string;
  paymentAmountRupees?: number;
  paymentProof?: string;
  documents?: RegDoc[];
}): Promise<void> {
  await api.post('/auth/register-resubmit', input);
}

// Public: complete a password reset using the token from an admin-issued link.
export async function resetPasswordWithToken(token: string, password: string): Promise<void> {
  await api.post('/auth/reset-password', { token, password });
}

// Public: request a password reset (admins are notified to issue a link).
export async function forgotPassword(email: string): Promise<void> {
  await api.post('/auth/forgot-password', { email });
}
