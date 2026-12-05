import { useState } from 'react';
import { motion } from 'framer-motion';
import { Delete, LockKeyhole } from 'lucide-react';
import type { Member } from '../types';
import { SealMascot } from './SealMascot';
import { PartnerSealAvatar } from './PartnerSealAvatar';

export function LoginScreen({
  ledgerName,
  members,
  onLogin,
}: {
  ledgerName: string;
  members: Member[];
  onLogin: (passcode: string, memberId: string) => Promise<void>;
}) {
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || 'partner_1');
  const [passcode, setPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleDigit = (d: string) => {
    if (submitting) return;
    setError(null);
    if (passcode.length < 16) {
      setPasscode((prev) => prev + d);
    }
  };

  const handleBackspace = () => {
    if (submitting) return;
    setError(null);
    setPasscode((prev) => prev.slice(0, -1));
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!passcode.trim() || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onLogin(passcode.trim(), selectedMemberId);
    } catch (err) {
      setError(err instanceof Error ? err.message : '登录失败');
      setPasscode('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-dvh flex items-center justify-center px-4 py-8 bg-[#F5F5F7] dark:bg-black">
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: 'spring', stiffness: 320, damping: 28 }}
        className="w-full max-w-[390px] apple-card rounded-[32px] px-6 py-7 flex flex-col items-center"
      >
        <SealMascot mood={error ? 'sweating' : 'chill'} size={108} />

        <h1 className="mt-2 text-[22px] font-semibold tracking-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
          {ledgerName}
        </h1>
        <p className="mt-1 text-[13px] text-[#86868B] dark:text-[#98989D]">
          选择今天掌勺记账的小海豹并解锁
        </p>

        {/* Partner selection */}
        <div className="mt-5 w-full grid grid-cols-2 gap-2.5">
          {members.map((m) => {
            const active = m.id === selectedMemberId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedMemberId(m.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                  active
                    ? 'border-[#007AFF] bg-[#007AFF]/[0.08] dark:bg-[#0A84FF]/15 shadow-xs'
                    : 'border-black/[0.06] dark:border-white/[0.09] bg-black/[0.02] dark:bg-white/[0.03]'
                }`}
              >
                <PartnerSealAvatar
                  variant={m.avatar_variant}
                  accentColor={m.accent_color}
                  size={34}
                />
                <div className="min-w-0">
                  <div className="text-[14px] font-medium truncate text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {m.nickname}
                  </div>
                  <div className="text-[11px] text-[#86868B]">
                    {active ? '当前设备' : '切换为我'}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Passcode input (supports both desktop keyboard and on-screen keypad) */}
        <form onSubmit={handleSubmit} className="mt-5 w-full">
          <div className="relative flex items-center">
            <LockKeyhole className="w-4 h-4 text-[#86868B] absolute left-3.5 pointer-events-none" />
            <input
              type="password"
              value={passcode}
              onChange={(e) => {
                setError(null);
                setPasscode(e.target.value);
              }}
              placeholder="输入共享口令（默认 5200）"
              aria-label="共享口令"
              className="w-full h-11 pl-10 pr-4 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[15px] tracking-widest text-center text-[#1D1D1F] dark:text-[#F5F5F7] placeholder:tracking-normal placeholder:text-[13px] placeholder:text-[#86868B] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/40"
            />
          </div>

          {error && (
            <p className="mt-2 text-center text-[12px] font-medium text-[#FF3B30]">
              {error}
            </p>
          )}

          {/* Apple-style numeric keypad */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handleDigit(digit)}
                className="h-12 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[19px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={handleBackspace}
              aria-label="退格"
              className="h-12 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform flex items-center justify-center text-[#636366] dark:text-[#AEAEB2] cursor-pointer"
            >
              <Delete className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-12 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] active:scale-95 transition-transform text-[19px] font-medium tabular-nums text-[#1D1D1F] dark:text-[#F5F5F7] hover:bg-black/[0.06] dark:hover:bg-white/[0.1] cursor-pointer"
            >
              0
            </button>
            <button
              type="submit"
              disabled={!passcode.trim() || submitting}
              className="h-12 rounded-2xl bg-[#007AFF] active:scale-95 transition-all text-[15px] font-semibold text-white disabled:opacity-40 cursor-pointer"
            >
              {submitting ? '开启中' : '解锁'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}
