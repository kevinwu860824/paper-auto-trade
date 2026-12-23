'use client'

import { useState, useEffect, useCallback } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Loader2, PieChart, ShieldCheck, AlertCircle, RefreshCw } from "lucide-react"
import { createClient } from '@/utils/supabase/client'
import { cn } from '@/lib/utils'

interface PortfolioItem {
  id: string;
  ticker: string;
  shares: number;
  average_cost: number;
}

export function PortfolioDashboard() {
  const [portfolio, setPortfolio] = useState<PortfolioItem[]>([])
  const [cash, setCash] = useState(0)
  const [quotes, setQuotes] = useState<Record<string, number>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [schwabConnected, setSchwabConnected] = useState<boolean | null>(null)
  const supabase = createClient()

  const fetchQuotes = useCallback(async (tickersStr?: string) => {
    const url = tickersStr
      ? `/api/portfolio/quotes?tickers=${tickersStr}`
      : `/api/watchlist/status`

    try {
      const res = await fetch(url)

      if (res.status === 401) {
        setSchwabConnected(false)
        return
      }

      if (!res.ok) throw new Error("Connection Health Check Failed")

      if (tickersStr) {
        const data = await res.json()
        setQuotes(data)
      }
      setSchwabConnected(true)
    } catch (err) {
      console.error("[PortfolioDashboard] Schwab Connectivity Error:", err)
      setSchwabConnected(false)
    }
  }, [])

  const fetchPortfolio = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await fetch('/api/portfolio')
      const result = await response.json()

      if (!result.success) throw new Error(result.error)

      const data = result.data
      const cashEntry = data.find((item: any) => item.ticker === 'CASH')
      const stockItems = data.filter((item: any) => item.ticker !== 'CASH') as PortfolioItem[]

      setCash(cashEntry ? Number(cashEntry.shares) : 0)
      setPortfolio(stockItems)

      if (stockItems.length > 0) {
        fetchQuotes(stockItems.map(i => i.ticker).join(','))
      } else {
        fetchQuotes()
      }
    } catch (err: any) {
      console.error("Failed to fetch portfolio:", err.message)
      setSchwabConnected(false)
    } finally {
      setIsLoading(false)
    }
  }, [fetchQuotes])

  useEffect(() => {
    fetchPortfolio()

    const channel = supabase
      .channel('portfolio_realtime_v2')
      .on('postgres_changes', { event: '*', table: 'portfolio', schema: 'public' }, () => {
        fetchPortfolio()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [supabase, fetchPortfolio])

  const hasQuotes = Object.keys(quotes).length > 0;

  const marketValue = portfolio.reduce((acc, item) => {
    const price = Number(quotes[item.ticker] || item.average_cost || 0)
    return acc + (Number(item.shares) * price)
  }, 0)

  const totalValue = marketValue + Number(cash)
  const isAumLoading = (isLoading || (portfolio.length > 0 && !hasQuotes)) && totalValue === 0;

  const totalPL = portfolio.reduce((acc, item) => {
    const price = quotes[item.ticker]
    if (!price) return acc
    return acc + ((Number(price) - Number(item.average_cost)) * Number(item.shares))
  }, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h3 className="text-xl font-black text-white italic tracking-tight flex items-center gap-2">
           <ShieldCheck className="text-emerald-400" />
           帳戶概覽
        </h3>

        <div className="flex items-center gap-2">
           {schwabConnected === true ? (
             <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/20 py-1 px-3 flex items-center gap-1.5 animate-in fade-in duration-500">
                <div className="h-1.5 w-1.5 bg-emerald-500 rounded-full animate-pulse" />
                Schwab Live Data Connected
             </Badge>
           ) : schwabConnected === false ? (
             <Badge variant="destructive" className="py-1 px-3 flex items-center gap-1.5">
                <AlertCircle size={12} />
                Schwab Unauthorized
             </Badge>
           ) : (
             <Badge variant="outline" className="text-slate-500 border-slate-800 py-1 px-3">
                <Loader2 size={12} className="animate-spin mr-1.5" /> Checking Connection
             </Badge>
           )}
           <button
             onClick={() => fetchPortfolio()}
             className="p-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 transition-colors"
           >
             <RefreshCw size={14} className={isLoading ? "animate-spin" : ""} />
           </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardContent className="pt-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">總資產估值 (AUM)</span>
              <span className={cn(
                "text-2xl font-black font-mono",
                isAumLoading ? "text-slate-500 text-sm animate-pulse" : "text-white"
              )}>
                {isAumLoading ? (
                  "等待報價中..."
                ) : (
                  "$" + totalValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
                )}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardContent className="pt-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">可用現金水位</span>
              <span className="text-2xl font-black text-emerald-400 font-mono">
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  "$" + cash.toLocaleString(undefined, { minimumFractionDigits: 2 })
                )}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-white/5 border-white/10 backdrop-blur-xl">
          <CardContent className="pt-6">
            <div className="flex flex-col">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">當前總盈虧 (P/L)</span>
              <span className={cn(
                "text-2xl font-black font-mono",
                totalPL >= 0 ? "text-emerald-400" : "text-rose-400"
              )}>
                {totalPL >= 0 ? '+' : ''}${Math.abs(totalPL).toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="bg-white/5 border-white/10 backdrop-blur-xl shadow-2xl overflow-hidden border-t-indigo-500/30 border-t-2">
        <CardHeader className="bg-white/[0.02] border-b border-white/5">
          <CardTitle className="text-sm font-bold text-white flex items-center gap-2">
             <PieChart size={16} className="text-indigo-400" /> 持倉明細與即時估值 (Schwab Live)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-white/[0.02]">
              <TableRow className="border-white/5 hover:bg-transparent">
                <TableHead className="text-slate-500 font-black text-[10px] uppercase">Ticker</TableHead>
                <TableHead className="text-right text-slate-500 font-black text-[10px] uppercase">股數</TableHead>
                <TableHead className="text-right text-slate-500 font-black text-[10px] uppercase">平均成本</TableHead>
                <TableHead className="text-right text-slate-500 font-black text-[10px] uppercase">Schwab 現價</TableHead>
                <TableHead className="text-right text-slate-500 font-black text-[10px] uppercase">未實現損益</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-24 text-center">
                    <Loader2 className="h-6 w-6 animate-spin mx-auto text-indigo-400" />
                  </TableCell>
                </TableRow>
              ) : portfolio.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="h-32 text-center text-slate-500 italic">
                    尚未建倉。
                  </TableCell>
                </TableRow>
              ) : (
                portfolio.map((item) => {
                  const livePrice = quotes[item.ticker]
                  const pl = livePrice ? (livePrice - Number(item.average_cost)) * Number(item.shares) : 0

                  return (
                    <TableRow key={item.id} className="border-white/5 hover:bg-white/[0.02] transition-colors group">
                      <TableCell className="font-mono font-black text-white text-base group-hover:text-indigo-400 transition-colors uppercase">
                        {item.ticker}
                      </TableCell>
                      <TableCell className="text-right font-mono text-slate-300">{item.shares}</TableCell>
                      <TableCell className="text-right font-mono text-slate-400">${Number(item.average_cost).toFixed(2)}</TableCell>
                      <TableCell className="text-right font-mono text-white font-bold">
                        {livePrice ? `$${livePrice.toFixed(2)}` : '--'}
                      </TableCell>
                      <TableCell className={cn(
                        "text-right font-mono font-black",
                        pl >= 0 ? "text-emerald-400" : "text-rose-400"
                      )}>
                        {pl >= 0 ? '+' : ''}{pl.toFixed(2)}
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
