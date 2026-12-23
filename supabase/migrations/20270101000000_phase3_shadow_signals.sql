-- Stage 2 Shadow Mode：Phase 3（純趨勢 + ATR 風控）策略訊號影子表。
--
-- 純觀察用途：只有 kronos_quant_backtest 的 live/supabase_writer.py 會寫入，
-- 跟現有的 positions / portfolio_state / portfolio / trade_signals 完全獨立，
-- 不會被任何既有的交易引擎讀取或寫入，也不會影響任何真實/模擬部位。
--
-- client_order_id 設 UNIQUE：同一天重跑 signal_runner.py 產生同樣的
-- client_order_id（格式 {date}_{ticker}_{action}_{strategy_version}）會
-- upsert 覆蓋同一列，不會產生重複紀錄。

create table if not exists public.phase3_shadow_signals (
  id bigint generated always as identity primary key,
  client_order_id text not null unique,
  ticker text not null,
  action text not null check (action in ('BUY', 'SELL', 'HOLD')),
  qty integer not null default 0,
  order_type text not null default 'MARKET_ON_OPEN',
  reason text not null,
  strategy_version text not null,
  target_trade_date date not null,
  generated_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.phase3_shadow_signals is
  'Stage 2 Shadow Mode：kronos_quant_backtest Phase 3 策略每日產生的 target_orders，純觀察用，不驅動任何實際交易。';

create index if not exists idx_phase3_shadow_signals_target_trade_date
  on public.phase3_shadow_signals (target_trade_date desc);

create index if not exists idx_phase3_shadow_signals_ticker
  on public.phase3_shadow_signals (ticker);

-- upsert 時順便更新 updated_at，方便之後在儀表板上看「這筆訊號最後一次被重新計算是什麼時候」。
create or replace function public.set_phase3_shadow_signals_updated_at()
returns trigger as $$
begin
  new.updated_at := now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_phase3_shadow_signals_updated_at on public.phase3_shadow_signals;
create trigger trg_phase3_shadow_signals_updated_at
  before update on public.phase3_shadow_signals
  for each row
  execute function public.set_phase3_shadow_signals_updated_at();

-- RLS：預設全鎖（不加任何 anon/authenticated 的 policy）。
-- 寫入端（Python，live/supabase_writer.py）用 SUPABASE_SERVICE_ROLE_KEY，
-- 讀取端（Next.js 的 /api/phase3-shadow-signals）用 createAdminSupabase()，
-- 兩者都走 service role、天生繞過 RLS，所以這張表不需要對 anon/authenticated
-- 開任何 policy——跟 /api/portfolio/route.ts 讀 `portfolio` 表的既有模式一致。
alter table public.phase3_shadow_signals enable row level security;
