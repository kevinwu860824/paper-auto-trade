import { TrendingUp, ShieldCheck, AlertCircle, Clock, Activity, ExternalLink } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { createClient } from "@/utils/supabase/server"
import Link from "next/link"
import { redirect } from "next/navigation"
import { LogoutButton } from "@/components/LogoutButton"
import { PortfolioDashboard } from "@/components/PortfolioDashboard"
import { Phase3ShadowSignals } from "@/components/Phase3ShadowSignals"
import { SchwabRealAccount } from "@/components/SchwabRealAccount"

export const revalidate = 60

function formatEt(value: string | null | undefined) {
  if (!value) return null
  return new Date(value).toLocaleString('zh-TW', { timeZone: 'America/New_York' }) + ' (ET)'
}

export default async function Dashboard() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return redirect('/login')

  const { data: expiresAtSetting } = await supabase
    .from('settings')
    .select('value')
    .eq('key', 'schwab_expires_at')
    .eq('user_id', user.id)
    .maybeSingle()

  const expiresAtMs = expiresAtSetting?.value ? Number(expiresAtSetting.value) : null
  const now = Date.now()

  let schwabStatusLabel = '未授權'
  let schwabStatusTone: 'ok' | 'warn' | 'error' = 'error'
  if (expiresAtMs) {
    if (expiresAtMs > now) {
      const remainingMinutes = Math.max(0, Math.floor((expiresAtMs - now) / 60000))
      schwabStatusLabel = `有效（剩餘 ${remainingMinutes} 分鐘）`
      schwabStatusTone = 'ok'
    } else {
      schwabStatusLabel = '已過期'
      schwabStatusTone = 'warn'
    }
  }

  const { data: lastScanLog } = await supabase
    .from('scan_logs')
    .select('created_at, status')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  const { data: snapshotInfo } = await supabase
    .from('market_snapshots')
    .select('updated_at')
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle()

  return (
    <main className="flex min-h-screen flex-col bg-slate-950 text-slate-50 selection:bg-emerald-500/30">
      <div className="fixed inset-0 z-0 bg-[radial-gradient(ellipse_at_top_right,_var(--tw-gradient-stops))] from-emerald-900/20 via-slate-950 to-slate-950 pointer-events-none" />

      <header className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 bg-slate-950/50 px-6 py-4 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
            <TrendingUp size={18} />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">
            AutoTrade <span className="font-light text-slate-400">Dashboard</span>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-sm">
          <Badge variant="outline" className="bg-sky-500/10 text-sky-400 border-sky-500/20 px-3 py-1 flex items-center gap-1.5">
            <Activity size={12} /> Shadow Mode
          </Badge>

          <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-lg px-3 py-1.5">
            {schwabStatusTone === 'ok' ? (
              <ShieldCheck size={14} className="text-emerald-400" />
            ) : (
              <AlertCircle size={14} className={schwabStatusTone === 'warn' ? "text-amber-400" : "text-rose-400"} />
            )}
            <span className="text-xs text-slate-300">Schwab：{schwabStatusLabel}</span>
            <Link
              href="/api/auth/schwab"
              className="flex items-center gap-1 text-xs text-emerald-400 hover:text-emerald-300 transition-colors ml-1"
            >
              重新授權 <ExternalLink size={10} />
            </Link>
          </div>

          <div className="flex items-center gap-2 bg-white/5 border border-white/5 rounded-lg px-3 py-1.5 text-xs text-slate-400">
            <Clock size={12} className="text-slate-500" />
            <span>
              trade：{lastScanLog ? `${lastScanLog.status === 'Success' ? '成功' : lastScanLog.status} @ ${formatEt(lastScanLog.created_at)}` : '尚無紀錄'}
            </span>
            <span className="text-slate-700">|</span>
            <span>sync：{snapshotInfo?.updated_at ? formatEt(snapshotInfo.updated_at) : '尚無紀錄'}</span>
          </div>

          <LogoutButton />
        </div>
      </header>

      <div className="z-10 flex-1 space-y-8 p-8 pt-6 max-w-7xl mx-auto w-full">
        <PortfolioDashboard />
        <SchwabRealAccount />
        <Phase3ShadowSignals />
      </div>
    </main>
  )
}
