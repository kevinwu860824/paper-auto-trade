'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Eye, Loader2, RefreshCw } from "lucide-react"

interface ShadowSignal {
  id: number
  client_order_id: string
  ticker: string
  action: 'BUY' | 'SELL' | 'HOLD'
  qty: number
  reason: string
  target_trade_date: string
  generated_at: string
  updated_at: string
}

const ACTION_BADGE_VARIANT: Record<ShadowSignal['action'], string> = {
  BUY: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30',
  SELL: 'bg-rose-500/20 text-rose-400 border-rose-500/30',
  HOLD: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
}

/**
 * Stage 2 Shadow Mode：唯讀顯示 kronos_quant_backtest Phase 3 策略（純趨勢 +
 * ATR 風控）每天算出的 target_orders。純觀察用——這個元件不寫入任何資料、
 * 不影響 `portfolio`/`positions` 的既有部位，只是讓你不用另外開終端機看
 * signal_runner.py 的 log，就能在儀表板上確認策略每天的判斷。
 */
export function Phase3ShadowSignals() {
  const [signals, setSignals] = useState<ShadowSignal[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchSignals = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/phase3-shadow-signals?limit=20')
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`)
      }
      setSignals(json.data)
    } catch (err: any) {
      console.error('[Phase3ShadowSignals] fetch failed:', err)
      setError(err.message || '讀取失敗')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSignals()
  }, [fetchSignals])

  return (
    <Card className="bg-white/5 border-white/10 border">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-slate-300">
            <Eye size={16} className="text-sky-400" />
            Phase 3 影子訊號（Shadow Mode）
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            kronos_quant_backtest 純趨勢+ATR風控策略的每日判斷，純觀察、不影響現有部位
          </CardDescription>
        </div>
        <button
          onClick={fetchSignals}
          disabled={isLoading}
          className="text-slate-400 hover:text-white transition-colors disabled:opacity-50"
          aria-label="重新整理"
        >
          {isLoading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
      </CardHeader>
      <CardContent>
        {error && (
          <p className="text-sm text-rose-400 py-4">讀取影子訊號失敗：{error}</p>
        )}
        {!error && !isLoading && signals.length === 0 && (
          <p className="text-sm text-slate-500 py-4">
            還沒有任何影子訊號——請確認 signal_runner.py 有加上 --shadow-supabase 執行過。
          </p>
        )}
        {!error && signals.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-slate-400">標的</TableHead>
                <TableHead className="text-slate-400">動作</TableHead>
                <TableHead className="text-slate-400 text-right">數量</TableHead>
                <TableHead className="text-slate-400">原因</TableHead>
                <TableHead className="text-slate-400">預計成交日</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {signals.map((signal) => (
                <TableRow key={signal.client_order_id} className="border-white/5">
                  <TableCell className="font-medium text-white">{signal.ticker}</TableCell>
                  <TableCell>
                    <Badge variant="outline" className={ACTION_BADGE_VARIANT[signal.action]}>
                      {signal.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right text-slate-300">{signal.qty}</TableCell>
                  <TableCell className="text-slate-400 text-xs">{signal.reason}</TableCell>
                  <TableCell className="text-slate-400 text-xs">{signal.target_trade_date}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
