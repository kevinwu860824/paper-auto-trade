'use client'

import { useCallback, useEffect, useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Landmark, Loader2, RefreshCw, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

interface SchwabPosition {
  ticker: string
  shares: number
  marketValue: number
  avgCost: number
  unrealizedPL: number
}

interface SchwabAccountData {
  balance: number
  liquidationValue: number
  positions: SchwabPosition[]
}

/**
 * 唯讀顯示 Schwab 真實帳戶（/api/schwab/account -> getRealAccountData）。
 * 跟 `PortfolioDashboard` 的模擬帳本（`portfolio` 表）完全獨立，不互相影響。
 */
export function SchwabRealAccount() {
  const [data, setData] = useState<SchwabAccountData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchAccount = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/schwab/account')
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json.error || `HTTP ${res.status}`)
      }
      setData(json.data)
    } catch (err: any) {
      console.error('[SchwabRealAccount] fetch failed:', err)
      setError(err.message || '讀取失敗')
      setData(null)
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchAccount()
  }, [fetchAccount])

  return (
    <Card className="bg-white/5 border-white/10 border">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div>
          <CardTitle className="flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-slate-300">
            <Landmark size={16} className="text-emerald-400" />
            Schwab 真實帳戶
          </CardTitle>
          <CardDescription className="text-xs text-slate-500 mt-1">
            直接讀取 Schwab API 的真實現金餘額與持股，唯讀顯示，不影響模擬帳本。
          </CardDescription>
        </div>
        <button
          onClick={fetchAccount}
          disabled={isLoading}
          className="text-slate-400 hover:text-white transition-colors disabled:opacity-50"
          aria-label="重新整理"
        >
          {isLoading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
        </button>
      </CardHeader>
      <CardContent>
        {error && (
          <div className="flex items-center gap-2 text-sm text-rose-400 py-4">
            <AlertCircle size={16} className="shrink-0" />
            <span>讀取真實帳戶失敗：{error}</span>
          </div>
        )}

        {!error && isLoading && !data && (
          <div className="flex items-center justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-400" />
          </div>
        )}

        {!error && data && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-black/20 rounded-xl p-4 border border-white/5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">現金餘額</p>
                <p className="text-2xl font-black font-mono text-emerald-400">
                  ${data.balance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
              <div className="bg-black/20 rounded-xl p-4 border border-white/5">
                <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">總資產 (Liquidation Value)</p>
                <p className="text-2xl font-black font-mono text-white">
                  ${data.liquidationValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </p>
              </div>
            </div>

            <Table>
              <TableHeader>
                <TableRow className="border-white/10 hover:bg-transparent">
                  <TableHead className="text-slate-400">標的</TableHead>
                  <TableHead className="text-right text-slate-400">股數</TableHead>
                  <TableHead className="text-right text-slate-400">市值</TableHead>
                  <TableHead className="text-right text-slate-400">成本</TableHead>
                  <TableHead className="text-right text-slate-400">未實現損益</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.positions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center text-slate-500 italic">
                      目前沒有真實持股。
                    </TableCell>
                  </TableRow>
                ) : (
                  data.positions.map((p) => (
                    <TableRow key={p.ticker} className="border-white/5">
                      <TableCell className="font-medium text-white uppercase">{p.ticker}</TableCell>
                      <TableCell className="text-right text-slate-300 font-mono">{p.shares}</TableCell>
                      <TableCell className="text-right text-slate-300 font-mono">${(p.marketValue || 0).toFixed(2)}</TableCell>
                      <TableCell className="text-right text-slate-400 font-mono">${(p.avgCost || 0).toFixed(2)}</TableCell>
                      <TableCell className={cn(
                        "text-right font-mono font-bold",
                        (p.unrealizedPL || 0) >= 0 ? "text-emerald-400" : "text-rose-400"
                      )}>
                        {(p.unrealizedPL || 0) >= 0 ? '+' : ''}${(p.unrealizedPL || 0).toFixed(2)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
