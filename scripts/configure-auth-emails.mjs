// CampusConnect-only configuration. Requires an explicitly supplied Management API token.
// SMTP credentials are deliberately left unchanged.
import { readFileSync } from 'node:fs';
const token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token) throw new Error('Set SUPABASE_ACCESS_TOKEN securely before running this script.');
const project = 'xsnhwtasvujjqwzytcso';
const patch = {
  site_url: 'https://campusconnect-portal-mu.vercel.app',
  uri_allow_list: 'https://campusconnect-portal-mu.vercel.app/auth/callback,https://campusconnect-portal-mu.vercel.app/auth/callback?recovery=1,http://localhost:4287/auth/callback',
  smtp_sender_name: 'CampusConnect',
  mailer_subjects_confirmation: 'Confirm your CampusConnect email',
  mailer_subjects_recovery: 'Reset your CampusConnect password',
  mailer_subjects_invite: 'Your invitation to CampusConnect',
};
for (const type of ['confirmation', 'recovery', 'invite']) patch[`mailer_templates_${type}_content`] = readFileSync(new URL(`../supabase/templates/${type}.html`, import.meta.url), 'utf8');
const response = await fetch(`https://api.supabase.com/v1/projects/${project}/config/auth`, { method: 'PATCH', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(patch) });
if (!response.ok) throw new Error(`CampusConnect email configuration rejected (${response.status}).`);
const config = await response.json();
for (const [field, value] of Object.entries(patch)) if (config[field] !== value) throw new Error(`Configuration verification failed: ${field}`);
console.log('CampusConnect callback URLs and three branded email templates verified. SMTP credentials preserved.');
