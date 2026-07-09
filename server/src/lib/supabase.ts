import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

let client: SupabaseClient | null = null;

/**
 * service_role キーで作られたクライアントを返す。
 *
 * service_role は RLS を無視します。つまり「この会話を読んでよいユーザーか」を
 * 判断する責任は、DB ではなくこのサーバー側にあります。
 * docs/architecture.md の 6 節を読んでから使ってください。
 */
export function getSupabaseAdmin(): SupabaseClient {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error(
      'SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY が未設定です。server/.env を確認してください。',
    );
  }

  client ??= createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return client;
}
