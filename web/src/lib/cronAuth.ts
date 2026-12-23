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
  const ok = authHeader === `Bearer ${cronSecret}`;

  if (!ok) {
    // 安全診斷 log：只比對長度/前綴/trim 後是否相等，絕對不要印出密鑰本身
    // 或密鑰的任何子字串。用來排查「Vercel 後台看起來設定正確，但比對
    // 還是失敗」的狀況（常見原因：貼上時夾帶了前後空白或換行字元、或
    // 不小心把 "Bearer " 也存進 CRON_SECRET 的值裡）。
    console.error('[Cron Auth Debug]', {
      hasHeader: Boolean(authHeader),
      headerLength: authHeader?.length ?? 0,
      expectedLength: `Bearer ${cronSecret}`.length,
      secretLength: cronSecret.length,
      headerStartsWithBearer: authHeader?.startsWith('Bearer ') ?? false,
      secretStartsWithBearer: cronSecret.startsWith('Bearer '),
      secretTrimmedMatch: authHeader?.trim() === `Bearer ${cronSecret.trim()}`,
    });
  }

  return ok;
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
