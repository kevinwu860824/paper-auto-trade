import { NextResponse } from 'next/server';

/**
 * 排程密鑰比對。Fail-closed：CRON_SECRET 沒有設定（undefined/空字串）一律視為
 * 驗證失敗，不能因為部署環境忘了設定這個變數，就讓排程端點對任何人開放。
 */
export function isCronSecretValid(request: Request): boolean {
  const cronSecret = process.env.CRON_SECRET;
  if (!cronSecret) {
    return false;
  }
  const authHeader = request.headers.get('authorization');
  return authHeader === `Bearer ${cronSecret}`;
}

/**
 * 給「只接受 CRON_SECRET、沒有登入 session 後備」的排程路由直接呼叫。
 * 回傳 null 代表通過驗證，可以繼續往下執行；回傳非 null 時，呼叫端應該
 * 直接把這個回應傳回去、不要再執行任何後續邏輯。
 */
export function requireCronSecret(request: Request): NextResponse | null {
  if (!process.env.CRON_SECRET) {
    console.error('[Cron Auth] CRON_SECRET 未設定，拒絕所有排程請求（fail-closed）。');
    return NextResponse.json(
      { error: 'Server misconfiguration: CRON_SECRET not set.' },
      { status: 500 }
    );
  }
  if (!isCronSecretValid(request)) {
    return NextResponse.json({ error: 'Unauthorized Cron Execution' }, { status: 401 });
  }
  return null;
}
