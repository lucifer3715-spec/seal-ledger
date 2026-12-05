import { useEffect, useState } from 'react';
import {
  Check,
  Database,
  Download,
  KeyRound,
  LogOut,
  Moon,
  Plus,
  RotateCcw,
  Sun,
  Monitor,
  Trash2,
  X,
} from 'lucide-react';
import type { AvatarVariant, BootstrapData, Member, ThemeMode, TransactionType } from '../types';
import { api } from '../lib/api';
import { CategoryIcon, COLOR_CHOICES, ICON_CHOICES } from '../lib/icons';
import { AVATAR_VARIANTS, PartnerSealAvatar } from './PartnerSealAvatar';

export function SettingsView({
  data,
  activeMemberId,
  themeMode,
  onChangeTheme,
  onSwitchActiveMember,
  onSaveProfile,
  onCreateCategory,
  onDeleteCategory,
  onResetDemo,
  onLogout,
}: {
  data: BootstrapData;
  activeMemberId: string;
  themeMode: ThemeMode;
  onChangeTheme: (mode: ThemeMode) => void;
  onSwitchActiveMember: (memberId: string) => void;
  onSaveProfile: (ledgerName: string, members: Member[]) => Promise<void>;
  onCreateCategory: (payload: {
    name: string;
    icon: string;
    color: string;
    type: TransactionType;
  }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onResetDemo: () => Promise<void>;
  onLogout: () => void;
}) {
  const [ledgerName, setLedgerName] = useState(data.ledgerName);
  const [members, setMembers] = useState<Member[]>(data.members);
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSavedTip, setProfileSavedTip] = useState(false);

  // New category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catType, setCatType] = useState<TransactionType>('expense');
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('tag');
  const [catColor, setCatColor] = useState('#007AFF');
  const [savingCat, setSavingCat] = useState(false);

  // Passcode change
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [passMsg, setPassMsg] = useState<{ text: string; ok: boolean } | null>(null);

  // Confirm reset
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setLedgerName(data.ledgerName);
    setMembers(data.members);
  }, [data.ledgerName, data.members]);

  const updateMemberField = (
    idx: number,
    patch: Partial<{ nickname: string; avatar_variant: AvatarVariant; accent_color: string }>,
  ) => {
    setMembers((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const handleSaveProfile = async () => {
    if (!ledgerName.trim()) return;
    setSavingProfile(true);
    try {
      await onSaveProfile(ledgerName.trim(), members);
      setProfileSavedTip(true);
      setTimeout(() => setProfileSavedTip(false), 2200);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleCreateCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    setSavingCat(true);
    try {
      await onCreateCategory({
        name: catName.trim(),
        icon: catIcon,
        color: catColor,
        type: catType,
      });
      setCatName('');
      setCatModalOpen(false);
    } finally {
      setSavingCat(false);
    }
  };

  const handlePasscodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassMsg(null);
    try {
      await api.updatePasscode(currentPass, newPass);
      setCurrentPass('');
      setNewPass('');
      setPassMsg({ text: '共享口令已更新，下次登录生效', ok: true });
    } catch (err) {
      setPassMsg({
        text: err instanceof Error ? err.message : '修改失败',
        ok: false,
      });
    }
  };

  const activeCategories = data.categories.filter((c) => c.is_archived === 0);

  return (
    <div className="space-y-4">
      <div className="pt-1">
        <p className="text-[12px] text-[#86868B]">个性化与数据管理</p>
        <h1 className="text-[22px] font-bold tracking-tight">设置</h1>
      </div>

      {/* Who am I on this device */}
      <div className="apple-card rounded-[26px] p-4">
        <div className="text-[13px] font-semibold mb-2.5">当前设备记账身份（默认归属人）</div>
        <div className="grid grid-cols-2 gap-2.5">
          {data.members.map((m) => {
            const active = m.id === activeMemberId;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSwitchActiveMember(m.id)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-2xl border transition-all cursor-pointer ${
                  active
                    ? 'border-[#007AFF] bg-[#007AFF]/10'
                    : 'border-black/[0.06] dark:border-white/[0.1]'
                }`}
              >
                <PartnerSealAvatar
                  variant={m.avatar_variant}
                  accentColor={m.accent_color}
                  size={30}
                />
                <span className="text-[14px] font-medium truncate">{m.nickname}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Ledger & Partner Names / Avatars */}
      <div className="apple-card rounded-[26px] p-4 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-[15px] font-semibold">账本与小海豹形象</span>
          <button
            type="button"
            onClick={handleSaveProfile}
            disabled={savingProfile}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#007AFF] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{profileSavedTip ? '已保存' : savingProfile ? '保存中' : '保存修改'}</span>
          </button>
        </div>

        <div>
          <label className="block text-[12px] text-[#86868B] mb-1">账本名称</label>
          <input
            type="text"
            value={ledgerName}
            onChange={(e) => setLedgerName(e.target.value)}
            maxLength={32}
            className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[14px] focus:outline-none focus:ring-2 focus:ring-[#007AFF]/35"
          />
        </div>

        <div className="space-y-3">
          {members.map((m, idx) => (
            <div
              key={m.id}
              className="p-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E]/80 space-y-2.5"
            >
              <div className="flex items-center gap-2.5">
                <PartnerSealAvatar
                  variant={m.avatar_variant}
                  accentColor={m.accent_color}
                  size={36}
                />
                <input
                  type="text"
                  value={m.nickname}
                  maxLength={12}
                  onChange={(e) => updateMemberField(idx, { nickname: e.target.value })}
                  className="flex-1 h-9 px-3 rounded-xl bg-white dark:bg-[#1C1C1E] text-[14px] font-medium focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1">
                  {AVATAR_VARIANTS.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => updateMemberField(idx, { avatar_variant: v.id })}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
                        m.avatar_variant === v.id
                          ? 'bg-[#1D1D1F] dark:bg-white text-white dark:text-black'
                          : 'bg-white/80 dark:bg-[#1C1C1E] text-[#636366] dark:text-[#AEAEB2]'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  {['#007AFF', '#FF9F0A', '#34C759', '#AF52DE', '#FF2D55'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => updateMemberField(idx, { accent_color: c })}
                      className={`w-5 h-5 rounded-full cursor-pointer ${
                        m.accent_color === c ? 'ring-2 ring-offset-1 ring-[#007AFF]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Theme Mode */}
      <div className="apple-card rounded-[26px] p-4">
        <div className="text-[14px] font-semibold mb-2.5">外观模式</div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: 'system' as const, label: '跟随系统', Icon: Monitor },
            { id: 'light' as const, label: '冰川浅色', Icon: Sun },
            { id: 'dark' as const, label: '深海暗色', Icon: Moon },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onChangeTheme(id)}
              className={`py-2.5 px-2 rounded-2xl flex items-center justify-center gap-1.5 text-[13px] font-medium border cursor-pointer transition-all ${
                themeMode === id
                  ? 'border-[#007AFF] bg-[#007AFF]/10 text-[#007AFF]'
                  : 'border-black/[0.06] dark:border-white/[0.08] text-[#636366] dark:text-[#AEAEB2]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Custom Categories */}
      <div className="apple-card rounded-[26px] p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[14px] font-semibold">记账分类（{activeCategories.length}）</span>
          <button
            type="button"
            onClick={() => setCatModalOpen(true)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[12px] font-medium text-[#007AFF] cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>新增分类</span>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {activeCategories.map((c) => (
            <div
              key={c.id}
              className="inline-flex items-center gap-1.5 pl-2 pr-2 py-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[12px]"
            >
              <CategoryIcon name={c.icon} className="w-3.5 h-3.5" color={c.color} />
              <span>{c.name}</span>
              <span className="text-[10px] text-[#86868B]">
                {c.type === 'income' ? '收' : '支'}
              </span>
              {!c.id.startsWith('cat_food') && activeCategories.length > 2 && (
                <button
                  type="button"
                  onClick={() => onDeleteCategory(c.id)}
                  aria-label={`删除 ${c.name}`}
                  className="text-[#86868B] hover:text-[#FF3B30] ml-0.5 cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Passcode update */}
      <form onSubmit={handlePasscodeSubmit} className="apple-card rounded-[26px] p-4 space-y-3">
        <div className="flex items-center gap-1.5 text-[14px] font-semibold">
          <KeyRound className="w-4 h-4 text-[#007AFF]" />
          <span>修改双人共享口令</span>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <input
            type="password"
            required
            placeholder="当前口令"
            value={currentPass}
            onChange={(e) => setCurrentPass(e.target.value)}
            className="h-10 px-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[13px] focus:outline-none"
          />
          <input
            type="password"
            required
            minLength={4}
            placeholder="新口令（≥4位）"
            value={newPass}
            onChange={(e) => setNewPass(e.target.value)}
            className="h-10 px-3 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[13px] focus:outline-none"
          />
        </div>
        {passMsg && (
          <p className={`text-[12px] ${passMsg.ok ? 'text-[#34C759]' : 'text-[#FF3B30]'}`}>
            {passMsg.text}
          </p>
        )}
        <button
          type="submit"
          className="w-full h-10 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[13px] font-semibold text-[#007AFF] cursor-pointer"
        >
          更新共享口令
        </button>
      </form>

      {/* Export & Backup */}
      <div className="apple-card rounded-[26px] p-4 space-y-2.5">
        <div className="text-[14px] font-semibold">数据导出与备份</div>
        <div className="grid grid-cols-2 gap-2.5">
          <a
            href={api.exportDownloadUrl('csv')}
            className="h-10 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            <Download className="w-4 h-4 text-[#007AFF]" />
            <span>导出 CSV 表格</span>
          </a>
          <a
            href={api.exportDownloadUrl('db')}
            className="h-10 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center gap-1.5 text-[13px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]"
          >
            <Database className="w-4 h-4 text-[#34C759]" />
            <span>下载 SQLite 备份</span>
          </a>
        </div>

        <div className="pt-2 flex items-center gap-2.5">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex-1 h-10 rounded-2xl bg-[#FF3B30]/10 text-[#FF3B30] flex items-center justify-center gap-1.5 text-[13px] font-medium cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>清空账单与心愿</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={async () => {
                await onResetDemo();
                setConfirmReset(false);
              }}
              className="flex-1 h-10 rounded-2xl bg-[#FF3B30] text-white flex items-center justify-center gap-1.5 text-[13px] font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>确认彻底清空</span>
            </button>
          )}

          <button
            type="button"
            onClick={onLogout}
            className="flex-1 h-10 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[#636366] dark:text-[#AEAEB2] flex items-center justify-center gap-1.5 text-[13px] font-medium cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>锁定账本</span>
          </button>
        </div>
      </div>

      {/* New Category Modal */}
      {catModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div
            onClick={() => setCatModalOpen(false)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <form
            onSubmit={handleCreateCat}
            className="relative w-full max-w-[380px] apple-card rounded-[28px] p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">新增分类</h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="w-7 h-7 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="inline-flex p-1 rounded-full bg-[#F5F5F7] dark:bg-[#2C2C2E]">
              {(['expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setCatType(t)}
                  className={`px-4 py-1 rounded-full text-[13px] font-semibold cursor-pointer ${
                    catType === t ? 'bg-white dark:bg-[#3A3A3C] shadow-xs' : 'text-[#86868B]'
                  }`}
                >
                  {t === 'expense' ? '支出分类' : '收入分类'}
                </button>
              ))}
            </div>

            <input
              type="text"
              required
              maxLength={10}
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="分类名称（例如：宠物、数码…）"
              className="w-full h-10 px-3.5 rounded-2xl bg-[#F5F5F7] dark:bg-[#2C2C2E] text-[14px] focus:outline-none"
            />

            <div className="grid grid-cols-8 gap-1.5">
              {ICON_CHOICES.map((ic) => (
                <button
                  key={ic}
                  type="button"
                  onClick={() => setCatIcon(ic)}
                  className={`h-9 rounded-xl flex items-center justify-center cursor-pointer ${
                    catIcon === ic ? 'bg-[#007AFF]/15 ring-1.5 ring-[#007AFF]' : 'bg-[#F5F5F7] dark:bg-[#2C2C2E]'
                  }`}
                >
                  <CategoryIcon name={ic} className="w-4 h-4" color={catIcon === ic ? catColor : undefined} />
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              {COLOR_CHOICES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer ${
                    catColor === c ? 'ring-2 ring-offset-2 ring-[#007AFF]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={savingCat}
              className="w-full h-11 rounded-2xl bg-[#007AFF] text-white text-[15px] font-semibold cursor-pointer"
            >
              {savingCat ? '添加中...' : '添加分类'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
