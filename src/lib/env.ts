import { z } from 'zod';

const supabaseUrlSchema = z
  .string()
  .url()
  .refine((value) => new URL(value).protocol === 'https:');
const supabaseAnonKeySchema = z.string().min(1);

const supabaseUrlResult = supabaseUrlSchema.safeParse(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
);
if (!supabaseUrlResult.success) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL is missing or invalid; set it in .env for local development.',
  );
}

const supabaseAnonKeyResult = supabaseAnonKeySchema.safeParse(
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
);
if (!supabaseAnonKeyResult.success) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_ANON_KEY is missing or invalid; set it in .env for local development.',
  );
}

export const env: {
  supabaseUrl: string;
  supabaseAnonKey: string;
  sentryDsn: string | undefined;
} = {
  supabaseUrl: supabaseUrlResult.data,
  supabaseAnonKey: supabaseAnonKeyResult.data,
  sentryDsn: z.string().optional().parse(process.env.EXPO_PUBLIC_SENTRY_DSN),
};
