import React, { useState, useMemo } from 'react';
import { ThemeConfig, GradientOption, Ticket, UserItem, StreetItem } from '../../types';
import { TicketCard } from '../TicketCard';
import {
  extractAddressParts,
  normalizeStreetName,
  canonicalStreetKey,
  cleanStreetPrefix,
  formatTicketAddressWithNewStreet,
  DEFAULT_STREETS,
} from '../../utils/streets';
import {
  Calendar as CalendarIcon,
  List,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Search,
  LayoutGrid,
  StretchHorizontal,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';

interface PlannedViewProps {
  theme: ThemeConfig;
  gradient: GradientOption;
  showFlatFallback: boolean;
  tickets: Ticket[];
  streets?: StreetItem[];
  currentUser?: UserItem | null;
  onOpenTicket: (ticket: Ticket) => void;
  onEditTicket?: (ticket: Ticket) => void;
  onAccept?: (ticketId: string) => void;
  onSetInProgress?: (ticketId: string) => void;
  onComplete?: (ticketId: string) => void;
  onUpdateTicketPhoneStatus?: (
    ticketId: string,
    newStatus: number,
    isAdditional?: boolean,
    additionalIndex?: number
  ) => void;
  canEdit?: boolean;
  canCreate?: boolean;
  canAccept?: boolean;
  canSetInProgress?: boolean;
  canComplete?: boolean;
  canSendMessenger?: boolean;
  canDelete?: boolean;
  onDelete?: (ticketId: string) => void;
  onInspectWorker?: (workerName: string) => void;
  onNewPlannedTicket: (prefilledDate?: string) => void;
  onNavigateToCompleted?: () => void;
  onBackToHome: () => void;
}

export const PlannedView: React.FC<PlannedViewProps> = ({
  theme,
  gradient,
  showFlatFallback,
  tickets,
  streets = [],
  currentUser,
  onOpenTicket,
  onEditTicket,
  onAccept,
  onSetInProgress,
  onComplete,
  onUpdateTicketPhoneStatus,
  canEdit = true,
  canCreate = canEdit,
  canAccept = false,
  canSetInProgress = false,
  canComplete = false,
  canSendMessenger = canEdit,
  canDelete = false,
  onDelete,
  onInspectWorker,
  onNewPlannedTicket,
  onNavigateToCompleted,
  onBackToHome,
}) => {
  const [viewMode, setViewMode] = useState<'calendar' | 'list'>('list');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);

  // Month navigation: open on current real month and year
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());

  // Selected date inside calendar
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(null);
  const [dayModalDate, setDayModalDate] = useState<string | null>(null);

  const monthNames = [
    'Январь',
    'Февраль',
    'Март',
    'Апрель',
    'Май',
    'Июнь',
    'Июль',
    'Август',
    'Сентябрь',
    'Октябрь',
    'Ноябрь',
    'Декабрь',
  ];

  const baseStreets = useMemo(() => {
    return streets && streets.length > 0 ? streets : DEFAULT_STREETS;
  }, [streets]);

  // Search and Layout mode for Planned tickets: 'compact' (grid) vs 'expanded' (full width rows)
  const [searchQuery, setSearchQuery] = useState('');
  const [streetQuery, setStreetQuery] = useState('');
  const [isStreetSuggestionsOpen, setIsStreetSuggestionsOpen] = useState(false);
  const [selectedStreetNotice, setSelectedStreetNotice] = useState<{
    oldName: string;
    newName: string;
  } | null>(null);

  const [plannedCardLayout, setPlannedCardLayout] = useState<'compact' | 'expanded'>(() => {
    try {
      const saved = localStorage.getItem('app_planned_card_layout') || localStorage.getItem('app_card_layout_mode');
      if (saved === 'compact' || saved === 'expanded') return saved;
    } catch (e) {}
    return 'expanded';
  });

  const handleSetPlannedCardLayout = (mode: 'compact' | 'expanded') => {
    setPlannedCardLayout(mode);
    try {
      localStorage.setItem('app_planned_card_layout', mode);
      localStorage.setItem('app_card_layout_mode', mode);
    } catch (e) {}
  };

  // User requirement:
  // "Плановые работы" если есть заявки со статусом "Выполнена" перемещать в "Выполненные работы" сохраняя надпись статус "Плановые".
  const allPlannedTickets = tickets.filter(
    (t) => t.planned || t.category === 'general'
  );

  // Build street directory items combining official directory + streets from planned tickets
  const allKnownStreetItems = useMemo(() => {
    const map = new Map<string, { name: string; oldNames: string }>();

    baseStreets.forEach((s) => {
      const clean = (s.current_name || '').trim();
      if (!clean) return;
      const key = canonicalStreetKey(clean) || clean.toLocaleLowerCase('ru-RU');
      map.set(key, {
        name: clean,
        oldNames: s.old_names || '',
      });
    });

    allPlannedTickets.forEach((t) => {
      let st = (t.street || '').trim();
      if (!st && t.address) {
        st = extractAddressParts(t).street;
      }
      if (!st) return;
      const norm = normalizeStreetName(st, baseStreets);
      const official = norm.officialName || st;
      const key = canonicalStreetKey(official) || official.toLocaleLowerCase('ru-RU');
      if (!map.has(key)) {
        map.set(key, { name: official, oldNames: '' });
      }
    });

    return Array.from(map.values()).sort((a, b) =>
      a.name.localeCompare(b.name, 'ru', { sensitivity: 'base' })
    );
  }, [baseStreets, allPlannedTickets]);

  // Helper to check if a query string matches an old street alias for a directory item
  const findMatchedOldAlias = (rawInput: string, oldNamesStr: string): string | null => {
    const qLower = rawInput.trim().toLowerCase();
    const qClean = cleanStreetPrefix(rawInput).toLowerCase();
    const qCanon = canonicalStreetKey(rawInput);
    if (!qLower || !oldNamesStr) return null;

    const aliases = oldNamesStr
      .split(/[,;]/)
      .map((a) => a.trim())
      .filter(Boolean);

    for (const alias of aliases) {
      const aLower = alias.toLowerCase();
      const aClean = cleanStreetPrefix(alias).toLowerCase();
      const aCanon = canonicalStreetKey(alias);
      if (
        (qCanon.length >= 2 && aCanon.includes(qCanon)) ||
        (qClean.length >= 2 && aClean.includes(qClean)) ||
        (qLower.length >= 2 && aLower.includes(qLower))
      ) {
        return alias;
      }
    }
    return null;
  };

  // Matching street suggestions for dropdown
  const matchingStreetSuggestions = useMemo(() => {
    const rawQ = streetQuery.trim().toLowerCase();
    const cleanQ = cleanStreetPrefix(streetQuery).toLowerCase();
    const canonQ = canonicalStreetKey(streetQuery);

    if (!rawQ) {
      return allKnownStreetItems.slice(0, 12).map((item) => ({
        ...item,
        matchedOldAlias: null as string | null,
      }));
    }

    const oldMatchedItems: Array<{ name: string; oldNames: string; matchedOldAlias: string | null }> = [];
    const currentMatchedItems: Array<{ name: string; oldNames: string; matchedOldAlias: string | null }> = [];

    allKnownStreetItems.forEach((item) => {
      const itemCanon = canonicalStreetKey(item.name);
      const itemLower = item.name.toLowerCase();
      const matchedOld = findMatchedOldAlias(streetQuery, item.oldNames);

      // Prioritize old-name matches when user is typing an old street name (and hasn't already picked new name)
      if (matchedOld && (!canonQ || itemCanon !== canonQ)) {
        oldMatchedItems.push({ ...item, matchedOldAlias: matchedOld });
      } else if (
        itemLower.includes(rawQ) ||
        (cleanQ && cleanStreetPrefix(item.name).toLowerCase().includes(cleanQ)) ||
        (canonQ && itemCanon.includes(canonQ))
      ) {
        currentMatchedItems.push({ ...item, matchedOldAlias: matchedOld });
      }
    });

    return [...oldMatchedItems, ...currentMatchedItems];
  }, [streetQuery, allKnownStreetItems]);

  // Detect if typed street query matches an old street name and user hasn't switched to new name yet
  const oldStreetChoiceCandidate = useMemo(() => {
    const trimmed = streetQuery.trim();
    if (trimmed.length < 2) return null;

    const norm = normalizeStreetName(trimmed, baseStreets);
    if (
      norm.isNormalized &&
      norm.officialName &&
      canonicalStreetKey(norm.officialName) !== canonicalStreetKey(trimmed)
    ) {
      return {
        oldName: norm.matchedOldName || trimmed,
        newName: norm.officialName,
      };
    }

    // Partial match against old_names (e.g. "Рокос", "Ленин", "Деснян")
    const qCanon = canonicalStreetKey(trimmed);
    const qClean = cleanStreetPrefix(trimmed).toLowerCase();
    if (qCanon.length >= 3 || qClean.length >= 3) {
      for (const s of baseStreets) {
        if (!s.old_names) continue;
        const matchedAlias = findMatchedOldAlias(trimmed, s.old_names);
        if (
          matchedAlias &&
          canonicalStreetKey(s.current_name) !== qCanon
        ) {
          return {
            oldName: matchedAlias,
            newName: s.current_name,
          };
        }
      }
    }

    return null;
  }, [streetQuery, baseStreets]);

  const handleSelectNewStreetName = (newName: string, oldName?: string | null) => {
    setStreetQuery(newName);
    setIsStreetSuggestionsOpen(false);
    if (oldName) {
      setSelectedStreetNotice({ oldName, newName });
    } else {
      setSelectedStreetNotice(null);
    }
  };

  // Active uncompleted planned tickets: shown in main view of "Плановые работы"
  const activePlannedTickets = allPlannedTickets.filter(
    (t) => t.status !== 'completed'
  );

  // Completed planned tickets: moved to "Выполненные работы"
  const completedPlannedTickets = allPlannedTickets.filter(
    (t) => t.status === 'completed'
  );

  // Active status filter: 'all' | 'in_progress' | 'in_waiting' | 'completed' (active buttons like on Главная)
  const [statusFilter, setStatusFilter] = useState<'all' | 'in_progress' | 'in_waiting' | 'completed'>('all');

  const basePlannedTickets =
    statusFilter === 'completed'
      ? completedPlannedTickets
      : statusFilter === 'all'
      ? activePlannedTickets
      : activePlannedTickets.filter((t) => t.status === statusFilter);

  const filteredPlannedTickets = basePlannedTickets.filter((t) => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const formattedAddr = formatTicketAddressWithNewStreet(t, baseStreets).toLowerCase();
      const matchesMain =
        (t.number || '').toLowerCase().includes(q) ||
        (t.title || '').toLowerCase().includes(q) ||
        (t.address || '').toLowerCase().includes(q) ||
        formattedAddr.includes(q) ||
        (t.assignee || '').toLowerCase().includes(q) ||
        (t.description || '').toLowerCase().includes(q) ||
        (t.category || '').toLowerCase().includes(q) ||
        (t.date || '').includes(q);
      if (!matchesMain) return false;
    }

    if (streetQuery.trim()) {
      const rawStreetQ = streetQuery.trim().toLowerCase();
      const cleanStreetQ = cleanStreetPrefix(streetQuery).toLowerCase();
      const canonStreetQ = canonicalStreetKey(streetQuery);
      const parts = extractAddressParts(t);
      const ticketStreetRaw = (t.street || parts.street || '').trim();
      const ticketNorm = normalizeStreetName(ticketStreetRaw, baseStreets);
      const ticketCanon = canonicalStreetKey(ticketNorm.officialName || ticketStreetRaw);
      const formattedAddr = formatTicketAddressWithNewStreet(t, baseStreets).toLowerCase();

      // Also resolve candidate canonical keys if user typed an old street name (partial or exact)
      const matchingDirectoryKeys = new Set<string>();
      const queryNorm = normalizeStreetName(streetQuery, baseStreets);
      if (queryNorm.officialName) {
        const k = canonicalStreetKey(queryNorm.officialName);
        if (k) matchingDirectoryKeys.add(k);
      }
      baseStreets.forEach((s) => {
        const curCanon = canonicalStreetKey(s.current_name);
        if (
          (canonStreetQ && curCanon.includes(canonStreetQ)) ||
          findMatchedOldAlias(streetQuery, s.old_names || '')
        ) {
          if (curCanon) matchingDirectoryKeys.add(curCanon);
        }
      });

      const matchesStreet =
        (ticketCanon && matchingDirectoryKeys.has(ticketCanon)) ||
        (canonStreetQ && ticketCanon && ticketCanon.includes(canonStreetQ)) ||
        (cleanStreetQ && ticketStreetRaw.toLowerCase().includes(cleanStreetQ)) ||
        (t.address || '').toLowerCase().includes(rawStreetQ) ||
        formattedAddr.includes(rawStreetQ);

      if (!matchesStreet) return false;
    }

    return true;
  });

  const inWaitingCount = activePlannedTickets.filter(
    (t) => t.status === 'in_waiting'
  ).length;
  const inProgressCount = activePlannedTickets.filter(
    (t) => t.status === 'in_progress'
  ).length;
  const completedCount = completedPlannedTickets.length;

  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  // Build days matrix for the month
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  // Adjust Monday = 0
  const startDayOffset = (firstDayOfMonth + 6) % 7;
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < startDayOffset; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  const getISODateString = (day: number) => {
    const mm = String(currentMonth + 1).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${currentYear}-${mm}-${dd}`;
  };

  const handleDayClick = (dayStr: string) => {
    setSelectedDateStr(dayStr);
  };

  const handleDayDoubleClick = (dayStr: string) => {
    setDayModalDate(dayStr);
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & View Toggle + New Ticket Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-purple-100">
        <div className="flex items-center gap-2 text-xs flex-wrap">
          <button
            onClick={onBackToHome}
            className="flex items-center gap-1 font-semibold text-purple-700 hover:text-purple-900 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Главная</span>
          </button>
          <span className="text-slate-300">/</span>
          <span className="font-bold text-slate-800">Плановые работы</span>
          {statusFilter !== 'all' && (
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="ml-2 px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 font-bold text-[10px] hover:bg-purple-200 transition-colors flex items-center gap-1 cursor-pointer"
              title="Сбросить фильтр статуса"
            >
              <span>
                Фильтр:{' '}
                {statusFilter === 'in_progress'
                  ? 'В работе'
                  : statusFilter === 'in_waiting'
                  ? 'В ожидании'
                  : 'Закрыто за сегодня'}
              </span>
              <span className="text-purple-600 font-black">✕</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end w-full sm:w-auto">
          {/* View toggle */}
          <div className="flex items-center p-1 rounded-xl border border-purple-200 bg-white text-xs">
            <button
              onClick={() => setViewMode('calendar')}
              className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'calendar'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-purple-900'
              }`}
            >
              <CalendarIcon className="w-3.5 h-3.5" />
              <span>Календарь</span>
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-purple-700 text-white shadow-xs'
                  : 'text-slate-600 hover:text-purple-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Список</span>
            </button>
          </div>

          {canCreate && (
            <button
              onClick={() => onNewPlannedTicket()}
              className="px-3.5 py-2 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-xs hover:opacity-95 cursor-pointer shrink-0"
              style={{
                background: showFlatFallback ? '#7652B5' : gradient.cssGradient,
              }}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Подать заявку</span>
            </button>
          )}
        </div>
      </div>

      {/* Summary / Filter Cards: "В работе", "В ожидании", "Закрыто за сегодня" — активные кликабельные кнопки как на Главной */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {/* 1. В работе */}
        <div
          onClick={() => setStatusFilter((prev) => (prev === 'in_progress' ? 'all' : 'in_progress'))}
          className={`cursor-pointer rounded-2xl p-4 border transition-all duration-200 relative overflow-hidden group shadow-2xs hover:shadow-xs select-none ${
            statusFilter === 'in_progress'
              ? 'ring-2 ring-amber-500 bg-amber-50/80 border-amber-400 shadow-sm scale-[1.01]'
              : 'border-amber-200/80 bg-white hover:border-amber-300 hover:bg-amber-50/30'
          }`}
          title={statusFilter === 'in_progress' ? 'Активен фильтр: В работе (клик — сбросить)' : 'Клик — показать только заявки «В работе»'}
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-amber-900">В работе</span>
              <div className="text-2xl font-black text-amber-950 mt-0.5">
                {inProgressCount}
              </div>
            </div>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold transition-transform group-hover:scale-105 ${
              statusFilter === 'in_progress' ? 'bg-amber-500 text-white shadow-xs' : 'bg-amber-100 text-amber-700'
            }`}>
              <Clock className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* 2. В ожидании */}
        <div
          onClick={() => setStatusFilter((prev) => (prev === 'in_waiting' ? 'all' : 'in_waiting'))}
          className={`cursor-pointer rounded-2xl p-4 border transition-all duration-200 relative overflow-hidden group shadow-2xs hover:shadow-xs select-none ${
            statusFilter === 'in_waiting'
              ? 'ring-2 ring-rose-500 bg-rose-50/80 border-rose-400 shadow-sm scale-[1.01]'
              : 'border-rose-200/80 bg-white hover:border-rose-300 hover:bg-rose-50/30'
          }`}
          title={statusFilter === 'in_waiting' ? 'Активен фильтр: В ожидании (клик — сбросить)' : 'Клик — показать только заявки «В ожидании»'}
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-rose-900">В ожидании</span>
              <div className="text-2xl font-black text-rose-950 mt-0.5">
                {inWaitingCount}
              </div>
            </div>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold transition-transform group-hover:scale-105 ${
              statusFilter === 'in_waiting' ? 'bg-rose-500 text-white shadow-xs' : 'bg-rose-100 text-rose-700'
            }`}>
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
        </div>

        {/* 3. Выполнено (в «Выполненные работы») */}
        <div
          onClick={() => setStatusFilter((prev) => (prev === 'completed' ? 'all' : 'completed'))}
          className={`cursor-pointer rounded-2xl p-4 border transition-all duration-200 relative overflow-hidden group shadow-2xs hover:shadow-xs select-none ${
            statusFilter === 'completed'
              ? 'ring-2 ring-emerald-500 bg-emerald-50/80 border-emerald-400 shadow-sm scale-[1.01]'
              : 'border-emerald-200/80 bg-white hover:border-emerald-300 hover:bg-emerald-50/30'
          }`}
          title={statusFilter === 'completed' ? 'Показаны выполненные плановые (клик — сбросить фильтр)' : 'Заявки со статусом «Выполнена» перемещаются в «Выполненные работы» с сохранением статуса «Плановые»'}
        >
          <div className="flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-emerald-900">
                {statusFilter === 'completed' ? 'Выполнено (активен)' : 'Выполнено (в архив)'}
              </span>
              <div className="text-2xl font-black text-emerald-950 mt-0.5">
                {completedCount}
              </div>
            </div>
            <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold transition-transform group-hover:scale-105 ${
              statusFilter === 'completed' ? 'bg-emerald-500 text-white shadow-xs' : 'bg-emerald-100 text-emerald-700'
            }`}>
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
        </div>
      </div>

      {/* Search (Main + Separate Street Search with old-to-new street selection) & Layout toggle */}
      <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-purple-200/80 shadow-2xs space-y-2.5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 flex-1 min-w-0">
            {/* Main Search */}
            <div className="relative flex-1 min-w-0 sm:max-w-xs md:max-w-sm">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-purple-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Поиск: № заявки, работа, мастер..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white shadow-2xs text-slate-800 font-medium placeholder:text-slate-400 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  title="Очистить общий поиск"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Separate Street Search right next to Main Search */}
            <div className="relative flex-1 min-w-0 sm:max-w-xs md:max-w-sm">
              <MapPin className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-purple-600" />
              <input
                type="text"
                value={streetQuery}
                onChange={(e) => {
                  setStreetQuery(e.target.value);
                  setIsStreetSuggestionsOpen(true);
                  if (selectedStreetNotice) {
                    setSelectedStreetNotice(null);
                  }
                }}
                onFocus={() => setIsStreetSuggestionsOpen(true)}
                onBlur={() => {
                  setTimeout(() => setIsStreetSuggestionsOpen(false), 200);
                }}
                placeholder="Поиск по улице (новое или старое назв.)..."
                className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white shadow-2xs text-slate-800 font-medium placeholder:text-slate-400 transition-all"
                autoComplete="off"
              />
              {streetQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setStreetQuery('');
                    setIsStreetSuggestionsOpen(false);
                    setSelectedStreetNotice(null);
                  }}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                  title="Очистить поиск по улице"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Dropdown street suggestions with explicit selection for new street name */}
              {isStreetSuggestionsOpen && matchingStreetSuggestions.length > 0 && (
                <div className="absolute left-0 right-0 top-full mt-1 z-50 bg-white rounded-xl border border-purple-200 shadow-xl max-h-64 overflow-y-auto divide-y divide-purple-50 animate-in fade-in">
                  <div className="px-2.5 py-1.5 bg-purple-50 text-[10px] font-extrabold text-purple-800 uppercase tracking-wider flex items-center justify-between sticky top-0 backdrop-blur-xs">
                    <span>Выбор улицы ({matchingStreetSuggestions.length})</span>
                    <span className="text-[9px] text-purple-600 font-semibold">Выберите новое название</span>
                  </div>
                  {matchingStreetSuggestions.map((item) => (
                    <button
                      key={item.name}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        handleSelectNewStreetName(item.name, item.matchedOldAlias);
                      }}
                      className={`w-full px-3 py-2 text-left text-xs hover:bg-purple-50 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        item.matchedOldAlias ? 'bg-amber-50/60 hover:bg-amber-50' : ''
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                          <span>{item.name}</span>
                          {item.matchedOldAlias && (
                            <span className="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                              Новое название
                            </span>
                          )}
                        </div>
                        {item.oldNames && (
                          <div className="text-[10px] text-slate-500 truncate mt-0.5">
                            {item.matchedOldAlias ? (
                              <span>
                                Старое название: <strong className="text-amber-800">{item.matchedOldAlias}</strong>
                              </span>
                            ) : (
                              <span>Прежнее назв.: {item.oldNames}</span>
                            )}
                          </div>
                        )}
                      </div>
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-lg font-bold shrink-0 ${
                          item.matchedOldAlias
                            ? 'bg-purple-700 text-white shadow-2xs'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {item.matchedOldAlias ? 'Выбрать новое' : 'Выбрать'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Кнопка переключения вида */}
            <button
              type="button"
              onClick={() => handleSetPlannedCardLayout(plannedCardLayout === 'compact' ? 'expanded' : 'compact')}
              className={`p-2 rounded-xl border transition-all cursor-pointer shadow-2xs flex items-center justify-center shrink-0 self-start sm:self-auto ${
                plannedCardLayout === 'expanded'
                  ? 'bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300 shadow-xs'
                  : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-50 hover:border-purple-300'
              }`}
              title={
                plannedCardLayout === 'compact'
                  ? 'Растянутый на весь экран'
                  : 'Компактный'
              }
              aria-label="Переключить размещение карточек"
            >
              {plannedCardLayout === 'compact' ? (
                <LayoutGrid className="w-4 h-4" />
              ) : (
                <StretchHorizontal className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="text-xs text-slate-500 font-medium shrink-0">
            {searchQuery.trim() || streetQuery.trim() ? (
              <span>
                Найдено плановых: <strong className="text-purple-900 font-bold">{filteredPlannedTickets.length}</strong> из {basePlannedTickets.length}
              </span>
            ) : (
              <span>
                Всего плановых: <strong className="text-purple-900 font-bold">{basePlannedTickets.length}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Interactive Prompt Banner: When an old street name is entered, offer to select the new official street name */}
        {oldStreetChoiceCandidate && (
          <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="leading-snug">
                Введено старое название «<strong>{oldStreetChoiceCandidate.oldName}</strong>» — выбрать новое название улицы:{' '}
                <strong className="text-purple-900">«{oldStreetChoiceCandidate.newName}»</strong>?
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                handleSelectNewStreetName(
                  oldStreetChoiceCandidate.newName,
                  oldStreetChoiceCandidate.oldName
                )
              }
              className="px-3 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] shadow-2xs transition-all cursor-pointer shrink-0 self-start sm:self-auto active:scale-95"
            >
              Выбрать «{oldStreetChoiceCandidate.newName}»
            </button>
          </div>
        )}

        {/* Confirmation Notice when user picked the new street name from an old name */}
        {!oldStreetChoiceCandidate && selectedStreetNotice && (
          <div className="p-2 rounded-xl bg-purple-50 border border-purple-200 text-purple-900 text-[11px] flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-purple-700 shrink-0" />
              <span>
                Выбрано новое название «<strong>{selectedStreetNotice.newName}</strong>» (вместо «{selectedStreetNotice.oldName}»).
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedStreetNotice(null)}
              className="text-purple-600 hover:text-purple-950 font-bold px-1 cursor-pointer"
              title="Скрыть уведомление"
            >
              ✕
            </button>
          </div>
        )}
      </div>

      {/* CALENDAR VIEW */}
      {viewMode === 'calendar' ? (
        <div className="bg-white p-5 rounded-2xl border border-purple-200/80 shadow-xs space-y-4">
          {/* Month & Year Navigation Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h2 className="text-lg font-black text-slate-900">
                {monthNames[currentMonth]} {currentYear}
              </h2>
              <span className="text-xs text-slate-400">
                Двойной щелчок по дате открывает заявки дня
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-900 transition-colors"
                title="Предыдущий месяц"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  const now = new Date();
                  setCurrentMonth(now.getMonth());
                  setCurrentYear(now.getFullYear());
                }}
                className="px-2.5 py-1 text-xs rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-900 font-medium"
              >
                Текущий
              </button>
              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-900 transition-colors"
                title="Следующий месяц"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Calendar Grid matching PersonalTasksView */}
          <div className="grid grid-cols-7 gap-2 text-center text-xs">
            {['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map((d, i) => (
              <span
                key={d}
                className={`font-bold py-1 rounded-md ${
                  i === 6 ? 'text-rose-600 bg-rose-100/80 font-black mx-1' : 'text-purple-900'
                }`}
              >
                {d}
              </span>
            ))}
            {calendarDays.map((day, idx) => {
              if (day === null) {
                return (
                  <div
                    key={`empty-${idx}`}
                    className="h-20 p-1 rounded-xl bg-slate-50/50 border border-transparent"
                  />
                );
              }

              const dayStr = getISODateString(day);
              const dayTickets = filteredPlannedTickets.filter((t) => t.date === dayStr);
              const hasActivePlanned = dayTickets.some(
                (t) => t.status !== 'completed'
              );
              const isSelected = selectedDateStr === dayStr;
              const isSunday = idx % 7 === 6;

              // Today check (current local date)
              const now = new Date();
              const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              const isToday = dayStr === todayIso;

              return (
                <div
                  key={dayStr}
                  onClick={() => handleDayClick(dayStr)}
                  onDoubleClick={() => handleDayDoubleClick(dayStr)}
                  className={`h-20 p-2 rounded-xl border flex flex-col justify-between cursor-pointer transition-all select-none ${
                    isSelected
                      ? 'ring-3 ring-purple-600 bg-purple-100 border-purple-500 shadow-sm z-20'
                      : isToday
                      ? 'ring-2 ring-purple-500/80 bg-purple-50/90 shadow-2xs z-10'
                      : hasActivePlanned
                      ? 'border-amber-300 bg-amber-50/60 hover:bg-amber-100/70'
                      : dayTickets.length > 0
                      ? 'border-emerald-300 bg-emerald-50/60 hover:bg-emerald-100/70'
                      : isSunday
                      ? 'border-rose-200/80 bg-rose-50/40 hover:bg-rose-100/60'
                      : 'border-purple-100 hover:bg-purple-50/60'
                  }`}
                  title={`Дата: ${dayStr}. Клик — выделить дату, двойной щелчок — заявки дня`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span
                        className={`font-bold text-xs ${
                          isSelected
                            ? 'text-white bg-purple-700 px-1.5 py-0.5 rounded-md font-black shadow-xs'
                            : isToday
                            ? 'text-purple-900 font-black'
                            : hasActivePlanned
                            ? 'text-amber-900 font-bold'
                            : dayTickets.length > 0
                            ? 'text-emerald-900'
                            : isSunday
                            ? 'text-rose-700 font-black'
                            : 'text-slate-700'
                        }`}
                      >
                        {day}
                      </span>
                      {isToday && (
                        <span className="text-[8px] font-black uppercase tracking-wider text-purple-700 bg-purple-100 px-1 py-0.2 rounded border border-purple-200">
                          Сегодня
                        </span>
                      )}
                    </div>

                    {hasActivePlanned && (
                      <span className="text-[9px] font-bold text-amber-800 bg-amber-100/90 px-1.5 py-0.2 rounded border border-amber-200 uppercase">
                        {dayTickets.length} план
                      </span>
                    )}
                  </div>

                  {/* Mini indicators */}
                  {dayTickets.length > 0 ? (
                    <div className="truncate text-[10px] font-bold text-slate-700 bg-white/90 px-1 py-0.5 rounded border border-purple-100 hover:border-purple-300">
                      {dayTickets[0].title}
                      {dayTickets.length > 1 && ` (+${dayTickets.length - 1})`}
                    </div>
                  ) : (
                    <span className="text-[9px] text-slate-400 font-normal">двойной клик — заявки</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* LIST VIEW - COMPACT GRID VS EXPANDED FULL WIDTH */
        <div className="space-y-3">
          {statusFilter === 'completed' && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Заявки со статусом <strong>«Выполнена»</strong> перемещаются в <strong>«Выполненные работы»</strong> с сохранением статуса <strong>«Плановые»</strong>.
                </span>
              </div>
              {onNavigateToCompleted && (
                <button
                  type="button"
                  onClick={onNavigateToCompleted}
                  className="px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs transition-colors shadow-2xs shrink-0 self-start sm:self-auto cursor-pointer"
                >
                  Перейти в «Выполненные работы» →
                </button>
              )}
            </div>
          )}

          <div className={plannedCardLayout === 'compact' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-3'}>
            {filteredPlannedTickets.map((t) => (
              <TicketCard
                key={t.id}
                ticket={t}
                theme={theme}
                isSelected={selectedTicketId === t.id}
                canEdit={canEdit}
                canAccept={canAccept}
                canSetInProgress={canSetInProgress}
                canComplete={canComplete}
                canSendMessenger={canSendMessenger}
                canDelete={canDelete}
                onDelete={onDelete}
                onSelect={() => {
                  setSelectedTicketId(selectedTicketId === t.id ? null : t.id);
                }}
                onAccept={(id) => onAccept?.(id)}
                onSetInProgress={(id) => onSetInProgress?.(id)}
                onComplete={(id) => onComplete?.(id)}
                onOpenDetails={(ticket) => onOpenTicket(ticket)}
                onEditTicket={onEditTicket}
                onInspectWorker={onInspectWorker}
                currentUser={currentUser}
                onUpdatePhoneStatus={onUpdateTicketPhoneStatus}
              />
            ))}
            {filteredPlannedTickets.length === 0 && (
              <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-purple-200 bg-white/50 text-xs text-slate-500 col-span-full">
                {searchQuery.trim() || streetQuery.trim()
                  ? `По запросу «${[searchQuery.trim(), streetQuery.trim()].filter(Boolean).join(' + ')}» плановых заявок не найдено.`
                  : statusFilter === 'completed'
                  ? 'Выполненных плановых заявок пока нет.'
                  : 'Активных плановых заявок пока нет.'}
              </div>
            )}
          </div>
        </div>
      )}

      {/* DAY DETAIL MODAL (v48.8: opens on double click on calendar day) */}
      {dayModalDate && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 border border-purple-200 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-purple-600">
                  Плановые работы на день
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Дата исполнения: {dayModalDate}
                </h3>
              </div>
              <button
                onClick={() => setDayModalDate(null)}
                className="text-slate-400 hover:text-slate-700"
              >
                ✕
              </button>
            </div>

            {/* List of day tickets */}
            {(() => {
              const dayTickets = filteredPlannedTickets.filter(
                (t) => t.date === dayModalDate
              );
              if (dayTickets.length === 0) {
                return (
                  <div className="p-6 rounded-xl bg-slate-50 text-center text-slate-500">
                    На этот день плановых заявок пока нет.
                  </div>
                );
              }
              return (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {dayTickets.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => {
                        setDayModalDate(null);
                        onOpenTicket(t);
                      }}
                      className="p-3 rounded-xl border border-purple-200 hover:border-purple-400 bg-purple-50/30 cursor-pointer space-y-1"
                    >
                      <div className="flex items-center justify-between font-bold">
                        <span className="text-purple-900">{t.number}</span>
                        <span className="text-[10px]">{t.status}</span>
                      </div>
                      <div className="text-slate-900 font-semibold">{t.title}</div>
                      <div className="text-slate-500 text-[11px]">{t.address}</div>
                    </div>
                  ))}
                </div>
              );
            })()}

            {/* Action: + Заявка с автопередачей выбранной даты */}
            <div className="pt-2 flex items-center justify-between border-t border-purple-100">
              <button
                onClick={() => setDayModalDate(null)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600"
              >
                Закрыть
              </button>

              {canCreate && (
                <button
                  onClick={() => {
                    const targetDate = dayModalDate;
                    setDayModalDate(null);
                    onNewPlannedTicket(targetDate);
                  }}
                  className="px-3.5 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold flex items-center gap-1 shadow-xs"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Добавить заявку на эту дату</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
