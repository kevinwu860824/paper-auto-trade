import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';
import { getRealAccountData } from '@/lib/schwabEngine';

// 唯讀端點：直接回傳 Schwab 真實帳戶的現金餘額與持股，不碰 `portfolio` 模擬帳本。
export async function GET() {
  const supabase = await createClient();

  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });

    const account = await getRealAccountData(user.id);
    return NextResponse.json({ success: true, data: account });
  } catch (error: any) {
    console.error('[Schwab Account API] Error:', error.message);
    const isAuthError =
      error.message?.includes('credentials not found') ||
      error.message?.includes('Refresh token missing') ||
      error.message?.includes('Token Refresh') ||
      error.message?.includes('Unauthorized');

    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch Schwab account data' },
      { status: isAuthError ? 401 : 500 }
    );
  }
}
