import { NextResponse } from 'next/server';
import { createAdminSupabase } from '@/utils/supabase';

// Stage 2 Shadow Mode：純唯讀端點，只回傳 kronos_quant_backtest 的
// live/supabase_writer.py 寫進 phase3_shadow_signals 的紀錄。
// 不會、也不應該有任何 POST/PUT/DELETE——這張表只給 Python 那端用
// service role 寫入，Next.js 這邊只負責顯示。
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const limit = Math.min(Number(searchParams.get('limit')) || 20, 100);

  try {
    const supabase = createAdminSupabase();
    const { data, error } = await supabase
      .from('phase3_shadow_signals')
      .select('*')
      .order('target_trade_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (error) {
      console.error('[Phase3 Shadow Signals API] Database Error:', error.message);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, data: data ?? [] });
  } catch (error: any) {
    console.error('[Phase3 Shadow Signals API] Critical Error:', error.message);
    return NextResponse.json(
      { success: false, error: 'Failed to fetch phase3 shadow signals', details: error.message },
      { status: 500 }
    );
  }
}
