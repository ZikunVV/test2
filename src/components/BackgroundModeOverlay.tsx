import React, { useState, useEffect } from 'react';
import {
  Radio,
  Volume2,
  BellRing,
  CheckCircle2,
  AlertCircle,
  MessageSquare,
  ClipboardList,
  ArrowLeft,
  Smartphone,
  Wifi,
  WifiOff,
  Play,
} from 'lucide-react';
import { useOnlineStatus } from '../utils/usePWAInstall';

export interface BackgroundAlertPreview {
  type: 'new_ticket' | 'urgent_ticket' | 'ticket_status' | 'new_message' | 'personal_task';
  title: string;
  description: string;
  time: string;
}

interface BackgroundModeOverlayProps {
  isOpen: boolean;
  volume: number;
  notifPermission: NotificationPermission | 'unsupported';
  onRequestNotifPermission: () => void;
  onTestSound: () => void;
  onExitBackgroundMode: () => void;
  onOpenMessages: () => void;
  newMessagesCount: number;
  newTicketsCount: number;
  lastAlert: BackgroundAlertPreview | null;
}

export const BackgroundModeOverlay: React.FC<BackgroundModeOverlayProps> = ({
  isOpen,
  volume,
  notifPermission,
  onRequestNotifPermission,
  onTestSound,
  onExitBackgroundMode,
  onOpenMessages,
  newMessagesCount,
  newTicketsCount,
  lastAlert,
}) => {
  const isOnline = useOnlineStatus();
  const [clockText, setClockText] = useState<string>(() =>
    new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
  );
  const [testPlayedFeedback, setTestPlayedFeedback] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const updateClock = () => {
      setClockText(
        new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 15000);
    return () => clearInterval(timer);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleTest = () => {
    onTestSound();
    setTestPlayedFeedback(true);
    setTimeout(() => setTestPlayedFeedback(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-[75] bg-slate-950 text-white flex flex-col justify-between p-4 sm:p-6 overflow-y-auto">
      {/* Top Bar */}
      <div className="max-w-lg w-full mx-auto flex items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
            <Radio className="w-5 h-5 text-emerald-400 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-emerald-400">
              Фоновый режим активен
            </div>
            <div className="text-[11px] text-slate-400">
              Дежурное ожидание сообщений и заявок
            </div>
          </div>
        </div>

        <div className="text-xl sm:text-2xl font-mono font-black text-slate-200 tabular-nums">
          {clockText}
        </div>
      </div>

      {/* Main Center Card */}
      <div className="max-w-lg w-full mx-auto my-4 space-y-4">
        {/* Status Matrix */}
        <div className="rounded-2xl bg-slate-900/90 border border-slate-800 p-4 space-y-3 shadow-2xl">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <Volume2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Фоновый аудио-канал телефона</span>
            </div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-extrabold">
              <CheckCircle2 className="w-3 h-3" />
              <span>Громкость {volume}%</span>
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              <BellRing className="w-4 h-4 text-purple-400 shrink-0" />
              <span>Уведомления при свёрнутом экране</span>
            </div>
            {notifPermission === 'granted' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[11px] font-extrabold">
                <CheckCircle2 className="w-3 h-3" />
                <span>Разрешены</span>
              </span>
            ) : notifPermission === 'denied' ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[11px] font-extrabold">
                <AlertCircle className="w-3 h-3" />
                <span>Запрещены в браузере</span>
              </span>
            ) : notifPermission === 'default' ? (
              <button
                type="button"
                onClick={onRequestNotifPermission}
                className="px-2.5 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-[11px] font-extrabold cursor-pointer transition-colors"
              >
                Включить Push
              </button>
            ) : (
              <span className="text-[11px] text-slate-400 font-bold">Аудио-канал</span>
            )}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-200">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-sky-400 shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>Связь с сервером</span>
            </div>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[11px] font-extrabold border ${
                isOnline
                  ? 'bg-sky-500/20 text-sky-300 border-sky-500/30'
                  : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
              }`}
            >
              {isOnline ? 'В сети (слушает)' : 'Нет сети'}
            </span>
          </div>
        </div>

        {/* Incoming Counters */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onOpenMessages}
            className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-sky-500/50 text-left transition-all cursor-pointer active:scale-98"
          >
            <div className="flex items-center justify-between gap-2">
              <MessageSquare className="w-4 h-4 text-sky-400" />
              <span className="text-xl font-black text-white tabular-nums">
                {newMessagesCount}
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-300 mt-1.5">
              Новых сообщений
            </div>
            <div className="text-[10px] text-sky-400 font-semibold mt-0.5">
              Нажмите, чтобы открыть →
            </div>
          </button>

          <button
            type="button"
            onClick={onExitBackgroundMode}
            className="p-3.5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-purple-500/50 text-left transition-all cursor-pointer active:scale-98"
          >
            <div className="flex items-center justify-between gap-2">
              <ClipboardList className="w-4 h-4 text-purple-400" />
              <span className="text-xl font-black text-white tabular-nums">
                {newTicketsCount}
              </span>
            </div>
            <div className="text-[11px] font-bold text-slate-300 mt-1.5">
              Новых заявок
            </div>
            <div className="text-[10px] text-purple-400 font-semibold mt-0.5">
              Перейти к списку →
            </div>
          </button>
        </div>

        {/* Latest Incoming Signal Preview */}
        {lastAlert && (
          <div className="rounded-2xl bg-indigo-950/70 border border-indigo-500/40 p-3.5 space-y-1">
            <div className="flex items-center justify-between gap-2 text-[10px] font-extrabold uppercase tracking-wider text-indigo-300">
              <span>Последний сигнал</span>
              <span className="font-mono">{lastAlert.time}</span>
            </div>
            <div className="text-xs font-black text-white">{lastAlert.title}</div>
            <div className="text-[11px] text-indigo-100/90 line-clamp-2">
              {lastAlert.description}
            </div>
          </div>
        )}

        {/* Phone usage tip */}
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-3.5 flex items-start gap-2.5 text-[11px] text-slate-300 leading-relaxed">
          <Smartphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div>
            <strong className="text-white">Для телефона:</strong> теперь вы можете свернуть браузер или переключиться на другое приложение — звуковой канал и уведомления будут срабатывать при каждом новом сообщении или заявке. Не закрывайте вкладку крестиком полностью.
          </div>
        </div>
      </div>

      {/* Bottom Action Buttons */}
      <div className="max-w-lg w-full mx-auto space-y-2.5 pb-2">
        <button
          type="button"
          onClick={handleTest}
          className="w-full py-3 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-xs flex items-center justify-center gap-2 transition-all cursor-pointer active:scale-98"
        >
          <Play className="w-4 h-4 text-emerald-400 fill-current" />
          <span>
            {testPlayedFeedback
              ? 'Звуковой сигнал и вибрация отправлены!'
              : 'Проверить звук сообщения'}
          </span>
        </button>

        <button
          type="button"
          onClick={onExitBackgroundMode}
          className="w-full py-3.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-black text-sm flex items-center justify-center gap-2 shadow-xl transition-all cursor-pointer active:scale-98"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Вернуться в приложение</span>
        </button>
      </div>
    </div>
  );
};
