import React, { useState, useRef, useEffect } from 'react';
import { ThemeConfig, GradientOption, PersonalTask, PersonalPerson, UserItem } from '../../types';
import { PhoneBadgeDisplay } from '../PhoneBadgeDisplay';
import { getUserSurname } from '../../utils/userUtils';
import { useLanguage } from '../../utils/i18n';
import { parseVoiceReminderCommand } from '../../utils/voiceReminderParser';
import {
  CheckSquare,
  FileText,
  Users,
  Calendar as CalendarIcon,
  List,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  CheckCircle2,
  Clock,
  BellRing,
  Trash2,
  X,
  Check,
  Lock,
  Phone,
  Building,
  Briefcase,
  MapPin,
  Plus,
  BookOpen,
  Search,
  Edit,
  Mic,
  MicOff,
  LayoutGrid,
  StretchHorizontal,
  AlertTriangle,
} from 'lucide-react';

interface PersonalTasksViewProps {
  theme: ThemeConfig;
  gradient: GradientOption;
  showFlatFallback: boolean;
  currentUser?: UserItem;
  canUseVoiceControl?: boolean;
  canUseVoiceReminder?: boolean;
  onOpenWriteToAdmin?: () => void;
  tasks: PersonalTask[];
  personalPeople: PersonalPerson[];
  onUpdateTask: (task: PersonalTask) => void;
  onCreateTask: (task: PersonalTask) => void;
  onDeleteTask: (id: string) => void;
  onUpdatePersonalPerson: (person: PersonalPerson) => void;
  onCreatePersonalPerson: (person: PersonalPerson) => void;
  onDeletePersonalPerson: (id: string) => void;
  onUpdatePersonPhoneStatus?: (personId: string, phoneIdx: number, newStatus: number) => void;
  onBackToHome: () => void;
}

export const PersonalTasksView: React.FC<PersonalTasksViewProps> = ({
  theme,
  gradient,
  showFlatFallback,
  currentUser,
  canUseVoiceControl = false,
  canUseVoiceReminder = false,
  onOpenWriteToAdmin,
  tasks,
  personalPeople,
  onUpdateTask,
  onCreateTask,
  onDeleteTask,
  onUpdatePersonalPerson,
  onCreatePersonalPerson,
  onDeletePersonalPerson,
  onUpdatePersonPhoneStatus,
  onBackToHome,
}) => {
  const isAuthorized = Boolean(currentUser && currentUser.approved);
  const userSurname = getUserSurname(currentUser);

  // View mode: 'calendar' | 'list' | 'phonebook' (defaults to list as requested)
  const [viewMode, setViewMode] = useState<'calendar' | 'list' | 'phonebook'>('list');
  const [activeListTab, setActiveListTab] = useState<'current' | 'completed'>('current');
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  // Layout mode for Personal cards/notes/phonebook: 'compact' (grid) vs 'expanded' (full width rows)
  const [personalCardLayout, setPersonalCardLayout] = useState<'compact' | 'expanded'>(() => {
    try {
      const saved = localStorage.getItem('app_personal_card_layout') || localStorage.getItem('app_card_layout_mode');
      if (saved === 'compact' || saved === 'expanded') return saved;
    } catch (e) {}
    return 'expanded';
  });

  const handleSetPersonalCardLayout = (mode: 'compact' | 'expanded') => {
    setPersonalCardLayout(mode);
    try {
      localStorage.setItem('app_personal_card_layout', mode);
      localStorage.setItem('app_card_layout_mode', mode);
    } catch (e) {}
  };

  // Selected calendar date in calendar mode (single click changes color)
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);

  // Month navigation for Personal Calendar: open on real current month and year
  const [currentYear, setCurrentYear] = useState<number>(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState<number>(() => new Date().getMonth());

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
  const startDayOffset = (firstDayOfMonth + 6) % 7; // Monday = 0
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < startDayOffset; i++) {
    calendarDays.push(null);
  }
  for (let d = 1; d <= daysInMonth; d++) {
    calendarDays.push(d);
  }

  // Filter tasks strictly by current authorized user account
  const myTasks = tasks.filter((t) => {
    if (!currentUser) return false;
    if (t.owner_user_id !== undefined) {
      return t.owner_user_id === currentUser.id;
    }
    // Backward compatibility for initial items if user id is 1
    return currentUser.id === 1;
  });

  const currentTasks = myTasks.filter((t) => t.status !== 'completed');
  const completedTasks = myTasks.filter((t) => t.status === 'completed');

  // Search in Personal Tasks & Notes
  const [tasksSearch, setTasksSearch] = useState('');

  const filterTaskBySearch = (t: PersonalTask) => {
    if (!tasksSearch.trim()) return true;
    const q = tasksSearch.toLowerCase().trim();
    return (
      (t.title || '').toLowerCase().includes(q) ||
      (t.description || '').toLowerCase().includes(q) ||
      (t.task_date || '').includes(q) ||
      (t.reminder_time_label || '').toLowerCase().includes(q) ||
      (t.owner_surname || '').toLowerCase().includes(q)
    );
  };

  const filteredCurrentTasks = currentTasks.filter(filterTaskBySearch);
  const filteredCompletedTasks = completedTasks.filter(filterTaskBySearch);

  // Filter personal people strictly by current user account
  const myPeople = personalPeople.filter((p) => {
    if (!currentUser) return false;
    return p.owner_user_id === currentUser.id;
  });

  // Modal for new/edit task
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<PersonalTask | null>(null);
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDate, setTaskDate] = useState('');
  const [taskReminderTime, setTaskReminderTime] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskStatus, setTaskStatus] = useState<'pending' | 'in_progress' | 'completed'>('pending');

  // Modal for new/edit personal person
  const [isPersonModalOpen, setIsPersonModalOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<PersonalPerson | null>(null);
  const [personFullNames, setPersonFullNames] = useState<string[]>(['']);
  const [personOrg, setPersonOrg] = useState('');
  const [personPos, setPersonPos] = useState('');
  const [personAddress, setPersonAddress] = useState('');
  const [personPhones, setPersonPhones] = useState<string[]>(['']);
  const [personPhoneStatuses, setPersonPhoneStatuses] = useState<number[]>([1]);
  const [personNotes, setPersonNotes] = useState('');
  const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);

  // Confirmation modal states for deleting a task or person
  const [confirmDeleteTask, setConfirmDeleteTask] = useState<PersonalTask | null>(null);
  const [confirmDeletePerson, setConfirmDeletePerson] = useState<PersonalPerson | null>(null);

  // Voice dictation (SpeechRecognition) for notes
  const { lang } = useLanguage();
  const [listeningField, setListeningField] = useState<'title' | 'desc' | 'personNotes' | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }
    setListeningField(null);
  };

  useEffect(() => {
    if (!isModalOpen && !isPersonModalOpen) {
      stopVoiceInput();
      setVoiceError(null);
    }
  }, [isModalOpen, isPersonModalOpen]);

  useEffect(() => {
    return () => {
      stopVoiceInput();
    };
  }, []);

  const toggleVoiceInput = (field: 'title' | 'desc' | 'personNotes') => {
    setVoiceError(null);

    if (!canUseVoiceControl) {
      setVoiceError(
        'Функция «Голосовой набор» доступна по разрешению Администратора. Чтобы подключить голосовое управление и диктовку заметок, обратитесь к Администратору.'
      );
      return;
    }

    if (listeningField === field) {
      stopVoiceInput();
      return;
    }

    stopVoiceInput();

    const SpeechRecognitionAPI =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionAPI) {
      setVoiceError('Ваш браузер не поддерживает голосовой набор (рекомендуется Chrome, Edge или Safari).');
      return;
    }

    try {
      const recognition = new SpeechRecognitionAPI();
      recognition.lang = lang === 'ua' ? 'uk-UA' : lang === 'en' ? 'en-US' : 'ru-RU';
      recognition.continuous = true;
      recognition.interimResults = false;

      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalTranscript += event.results[i][0].transcript + ' ';
          }
        }
        const cleaned = finalTranscript.trim();
        if (!cleaned) return;

        if (field === 'title') {
          const parsedRem = parseVoiceReminderCommand(cleaned);
          if (parsedRem && canUseVoiceReminder) {
            setTaskTitle(`🔔 ${parsedRem.title}`);
            setTaskDate(parsedRem.taskDateIso);
            const dt = new Date(parsedRem.reminderAtIso);
            setTaskReminderTime(
              `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
            );
          } else {
            setTaskTitle((prev) => (prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned));
          }
        } else if (field === 'desc') {
          setTaskDesc((prev) => (prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned));
        } else if (field === 'personNotes') {
          setPersonNotes((prev) => (prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned));
        }
      };

      recognition.onerror = (event: any) => {
        if (event.error === 'not-allowed') {
          setVoiceError('Доступ к микрофону запрещён. Разрешите использование микрофона в браузере.');
        } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
          setVoiceError('Не удалось распознать речь. Попробуйте ещё раз.');
        }
        setListeningField(null);
      };

      recognition.onend = () => {
        setListeningField((current) => (current === field ? null : current));
      };

      recognitionRef.current = recognition;
      setListeningField(field);
      recognition.start();
    } catch (err) {
      setVoiceError('Не удалось запустить голосовой ввод.');
      setListeningField(null);
    }
  };

  // Телефонная книга search
  const [phonebookSearch, setPhonebookSearch] = useState('');

  const filteredPhonebook = myPeople.filter((p) => {
    if (!phonebookSearch.trim()) return true;
    const q = phonebookSearch.toLowerCase();
    const nameMatch =
      p.full_name.toLowerCase().includes(q) ||
      (p.full_names || []).some((n) => n.toLowerCase().includes(q));
    const orgMatch = (p.organization || '').toLowerCase().includes(q);
    const posMatch = (p.position || '').toLowerCase().includes(q);
    const addrMatch = (p.residence_address || '').toLowerCase().includes(q);
    const phoneMatch = (p.phones || []).some((ph) => ph.toLowerCase().includes(q));
    const notesMatch = (p.notes || '').toLowerCase().includes(q);
    return nameMatch || orgMatch || posMatch || addrMatch || phoneMatch || notesMatch;
  });

  // Handlers for Tasks
  const handleOpenCreateTask = (prefilledDate?: string) => {
    if (!isAuthorized) return;
    setEditingTask(null);
    setTaskTitle('');
    setTaskDate(prefilledDate || '');
    setTaskReminderTime('');
    setTaskDesc('');
    setTaskStatus('pending');
    setIsModalOpen(true);
  };

  const handleOpenEditTask = (task: PersonalTask) => {
    if (!isAuthorized || task.owner_user_id !== currentUser?.id) return;
    setEditingTask(task);
    setTaskTitle(task.title);
    setTaskDate(task.task_date || '');
    if (task.reminder_at_iso) {
      const dt = new Date(task.reminder_at_iso);
      if (!isNaN(dt.getTime())) {
        setTaskReminderTime(
          `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`
        );
      } else {
        setTaskReminderTime('');
      }
    } else {
      setTaskReminderTime('');
    }
    setTaskDesc(task.description);
    setTaskStatus(task.status);
    setIsModalOpen(true);
  };

  const handleSaveTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !currentUser) return;

    let finalDate = taskDate.trim();
    let reminderAtIso: string | undefined;
    let reminderLabel: string | undefined;

    if (taskReminderTime.trim()) {
      const now = new Date();
      const [hhStr, mmStr] = taskReminderTime.trim().split(':');
      const hh = parseInt(hhStr || '0', 10);
      const mm = parseInt(mmStr || '0', 10);
      const target = finalDate ? new Date(`${finalDate}T00:00:00`) : new Date(now);
      target.setHours(hh, mm, 0, 0);
      if (!finalDate && target.getTime() <= now.getTime() - 60 * 1000) {
        target.setDate(target.getDate() + 1);
      }
      const yyyy = target.getFullYear();
      const mo = String(target.getMonth() + 1).padStart(2, '0');
      const dd = String(target.getDate()).padStart(2, '0');
      finalDate = `${yyyy}-${mo}-${dd}`;
      reminderAtIso = target.toISOString();
      reminderLabel = `${finalDate} в ${taskReminderTime.trim()}`;
    }

    if (editingTask) {
      onUpdateTask({
        ...editingTask,
        title: taskTitle.trim(),
        task_date: finalDate,
        description: taskDesc.trim(),
        status: taskStatus,
        owner_user_id: currentUser.id,
        owner_surname: editingTask.owner_surname || userSurname,
        reminder_at_iso: reminderAtIso,
        reminder_time_label: reminderLabel,
        reminder_fired: reminderAtIso ? false : undefined,
      });
    } else {
      const newTask: PersonalTask = {
        id: `pt-${Date.now()}`,
        title: taskTitle.trim(),
        task_date: finalDate,
        description: taskDesc.trim(),
        status: taskStatus,
        owner_user_id: currentUser.id,
        owner_surname: userSurname,
        reminder_at_iso: reminderAtIso,
        reminder_time_label: reminderLabel,
        reminder_fired: reminderAtIso ? false : undefined,
      };
      onCreateTask(newTask);
    }
    setIsModalOpen(false);
  };

  const handleToggleComplete = (task: PersonalTask) => {
    if (!isAuthorized || (task.owner_user_id && task.owner_user_id !== currentUser?.id)) return;
    const nextStatus = task.status === 'completed' ? 'in_progress' : 'completed';
    onUpdateTask({ ...task, status: nextStatus });
  };

  // Handlers for Personal People in this account
  const handleOpenCreatePerson = () => {
    if (!isAuthorized) return;
    setEditingPerson(null);
    setPersonFullNames(['']);
    setPersonOrg('');
    setPersonPos('');
    setPersonAddress('');
    setPersonPhones(['']);
    setPersonPhoneStatuses([1]);
    setPersonNotes('');
    setIsPersonModalOpen(true);
  };

  const handleOpenEditPerson = (p: PersonalPerson) => {
    if (!isAuthorized || p.owner_user_id !== currentUser?.id) return;
    setEditingPerson(p);

    const namesList =
      p.full_names && p.full_names.length > 0
        ? [...p.full_names]
        : p.full_name
        ? p.full_name
            .split(/[,;\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [''];
    setPersonFullNames(namesList.length > 0 ? namesList : ['']);

    setPersonOrg(p.organization || '');
    setPersonPos(p.position || '');
    setPersonAddress(p.residence_address || '');

    const phonesList = p.phones && p.phones.length > 0 ? [...p.phones] : [''];
    setPersonPhones(phonesList);
    setPersonPhoneStatuses(
      p.phone_statuses && p.phone_statuses.length > 0
        ? [...p.phone_statuses]
        : phonesList.map(() => 1)
    );

    setPersonNotes(p.notes || '');
    setIsPersonModalOpen(true);
  };

  const handlePersonNameChange = (idx: number, val: string) => {
    const updated = [...personFullNames];
    updated[idx] = val;
    setPersonFullNames(updated);
  };

  const handleAddPersonName = () => {
    setPersonFullNames((prev) => [...prev, '']);
  };

  const handleRemovePersonName = (idx: number) => {
    if (personFullNames.length <= 1) {
      setPersonFullNames(['']);
    } else {
      setPersonFullNames((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handlePersonPhoneChange = (idx: number, val: string) => {
    const updated = [...personPhones];
    updated[idx] = val;
    setPersonPhones(updated);
  };

  const handleAddPersonPhone = () => {
    setPersonPhones((prev) => [...prev, '']);
    setPersonPhoneStatuses((prev) => [...prev, 1]);
  };

  const handleRemovePersonPhone = (idx: number) => {
    if (personPhones.length <= 1) {
      setPersonPhones(['']);
      setPersonPhoneStatuses([1]);
    } else {
      setPersonPhones((prev) => prev.filter((_, i) => i !== idx));
      setPersonPhoneStatuses((prev) => prev.filter((_, i) => i !== idx));
    }
  };

  const handleSavePerson = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNames = personFullNames.map((n) => n.trim()).filter(Boolean);
    if (cleanNames.length === 0 || !currentUser) return;
    const cleanPhones = personPhones.map((ph) => ph.trim()).filter(Boolean);
    const validStatuses = cleanPhones.map((_, i) => personPhoneStatuses[i] || 1);

    const combinedFullName = cleanNames.join(', ');

    if (editingPerson) {
      onUpdatePersonalPerson({
        ...editingPerson,
        full_name: combinedFullName,
        full_names: cleanNames,
        organization: personOrg.trim(),
        position: personPos.trim(),
        residence_address: personAddress.trim(),
        phones: cleanPhones,
        phone_statuses: validStatuses,
        notes: personNotes.trim(),
        owner_user_id: currentUser.id,
        owner_surname: editingPerson.owner_surname || userSurname,
      });
    } else {
      const newPerson: PersonalPerson = {
        id: `my-pp-${Date.now()}`,
        full_name: combinedFullName,
        full_names: cleanNames,
        organization: personOrg.trim(),
        position: personPos.trim(),
        residence_address: personAddress.trim(),
        phones: cleanPhones,
        phone_statuses: validStatuses,
        notes: personNotes.trim(),
        owner_user_id: currentUser.id,
        owner_surname: userSurname,
      };
      onCreatePersonalPerson(newPerson);
    }
    setIsPersonModalOpen(false);
  };

  // If user is not authorized
  if (!isAuthorized) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-2 text-xs pb-3 border-b border-purple-100">
          <button
            onClick={onBackToHome}
            className="flex items-center gap-1 font-semibold text-purple-700 hover:text-purple-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Главная</span>
          </button>
          <span className="text-slate-300">/</span>
          <span className="font-bold text-slate-800">Личный список дел</span>
        </div>

        <div className="p-8 rounded-2xl border border-purple-200 bg-white shadow-xs text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base text-slate-900">
            Доступ ограничен
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Личный список дел доступен только авторизованным пользователям под своей учётной записью.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb & Actions Bar */}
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
          <span className="font-bold text-slate-800">
            Личный список дел ({userSurname})
          </span>
          <span
            className="px-2 py-0.5 rounded-lg bg-purple-100 text-purple-900 border border-purple-200 font-mono font-bold text-[11px]"
            title="Лимит личных записей, установленный Администратором в разделе «Права»"
          >
            Записей: {myTasks.length} / {typeof currentUser?.personal_tasks_limit === 'number' ? currentUser.personal_tasks_limit : 100}
          </span>
        </div>

        {/* View toggle: Календарь - Список, Телефонная книга, Сделать заметку */}
        <div className="flex items-center gap-2 flex-wrap justify-between sm:justify-end w-full sm:w-auto">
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

          {/* Кнопка Телефонная книга рядом с Сделать заметку */}
          <button
            onClick={() => setViewMode('phonebook')}
            className={`px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shadow-xs transition-all border cursor-pointer shrink-0 ${
              viewMode === 'phonebook'
                ? 'bg-purple-800 text-white border-purple-900 ring-2 ring-purple-300'
                : 'border-purple-200 bg-white hover:bg-purple-50 text-purple-900 active:scale-95'
            }`}
            title="Открыть телефонную книгу"
          >
            <BookOpen className={`w-3.5 h-3.5 ${viewMode === 'phonebook' ? 'text-white' : 'text-purple-700'}`} />
            <span>Телефонная книга</span>
            {myPeople.length > 0 && (
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-black border ${
                  viewMode === 'phonebook'
                    ? 'bg-purple-950 text-purple-100 border-purple-700'
                    : 'bg-purple-100 text-purple-900 border-purple-200'
                }`}
              >
                {myPeople.length}
              </span>
            )}
          </button>

          {/* Кнопка Сделать заметку */}
          <button
            onClick={() => handleOpenCreateTask(selectedCalendarDate || undefined)}
            className="px-3.5 py-1.5 rounded-xl text-white font-bold text-xs flex items-center gap-1.5 shadow-xs hover:opacity-95 cursor-pointer shrink-0"
            style={{
              background: showFlatFallback ? '#7652B5' : gradient.cssGradient,
            }}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Сделать заметку</span>
          </button>
        </div>
      </div>

      {/* VIEW MODE: CALENDAR */}
      {viewMode === 'calendar' && (
        <div className="bg-white p-5 rounded-2xl border border-purple-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-base text-slate-900">
                Личный календарь дел ({userSurname}) — {monthNames[currentMonth]} {currentYear}
              </h3>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-700"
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
                className="px-2.5 py-1 text-xs rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-900 font-medium transition-colors"
                title="Перейти на текущий месяц"
              >
                Текущий
              </button>
              <button
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg border border-purple-200 hover:bg-purple-50 text-purple-700"
                title="Следующий месяц"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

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
                return <div key={`empty-${idx}`} className="h-20 p-1 rounded-xl bg-slate-50/50 border border-transparent" />;
              }

              const mm = String(currentMonth + 1).padStart(2, '0');
              const dd = String(day).padStart(2, '0');
              const dateStr = `${currentYear}-${mm}-${dd}`;
              const dayTasks = myTasks.filter((t) => t.task_date === dateStr);
              const hasPending = dayTasks.some((t) => t.status !== 'completed');
              const isSunday = idx % 7 === 6;

              // Today check
              const now = new Date();
              const todayIso = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
              const isToday = dateStr === todayIso;

              const isSelected = selectedCalendarDate === dateStr;

              return (
                <div
                  key={`day-${day}`}
                  onClick={() => setSelectedCalendarDate(dateStr)}
                  onDoubleClick={() => handleOpenCreateTask(dateStr)}
                  className={`h-20 p-2 rounded-xl border flex flex-col justify-between cursor-pointer transition-all select-none ${
                    isSelected
                      ? 'ring-3 ring-purple-600 bg-purple-100 border-purple-500 shadow-sm z-20'
                      : isToday
                      ? 'ring-2 ring-purple-500/80 bg-purple-50/90 shadow-2xs z-10'
                      : hasPending
                      ? 'border-amber-300 bg-amber-50/60 hover:bg-amber-100/70'
                      : dayTasks.length > 0
                      ? 'border-emerald-300 bg-emerald-50/60 hover:bg-emerald-100/70'
                      : isSunday
                      ? 'border-rose-200/80 bg-rose-50/40 hover:bg-rose-100/60'
                      : 'border-purple-100 hover:bg-purple-50/60'
                  }`}
                  title={`Дата: ${dateStr}. Клик — выделить дату, двойной клик — новая заметка`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1">
                      <span
                        className={`font-bold text-xs ${
                          isSelected
                            ? 'text-white bg-purple-700 px-1.5 py-0.5 rounded-md font-black shadow-xs'
                            : isToday
                            ? 'text-purple-900 font-black'
                            : hasPending
                            ? 'text-amber-900'
                            : dayTasks.length > 0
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
                    {dayTasks.length > 0 && (
                      <span className="w-2 h-2 rounded-full bg-purple-600" />
                    )}
                  </div>
                  {dayTasks.length > 0 ? (
                    <div
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        handleOpenEditTask(dayTasks[0]);
                      }}
                      className="truncate text-[10px] font-bold text-slate-700 bg-white/90 px-1 py-0.5 rounded border border-purple-100 hover:border-purple-300"
                    >
                      {dayTasks[0].title}
                      {dayTasks.length > 1 && ` (+${dayTasks.length - 1})`}
                    </div>
                  ) : (
                    <span className="text-[9px] text-slate-400">+ заметка</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* VIEW MODE: LIST (ЛИЧНЫЙ СПИСОК ДЕЛ И СПИСОК ЗАМЕТОК) */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          {/* Tabs Bar & Search Toolbar in List Mode */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-white p-3.5 sm:p-4 rounded-2xl border border-purple-200 shadow-2xs">
            <div className="flex items-center p-1 rounded-xl border border-purple-200 bg-white text-xs shrink-0">
              <button
                type="button"
                onClick={() => setActiveListTab('current')}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeListTab === 'current'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-purple-900'
                }`}
              >
                Текущие дела ({filteredCurrentTasks.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveListTab('completed')}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                  activeListTab === 'completed'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'text-slate-600 hover:text-purple-900'
                }`}
              >
                Свои выполненные ({filteredCompletedTasks.length})
              </button>
            </div>

            {/* Поисковая строка по заметкам/делам + кнопка компактный с правой стороны поиска как на Главная */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative w-full sm:w-80 md:w-96">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-purple-500" />
                <input
                  type="text"
                  value={tasksSearch}
                  onChange={(e) => setTasksSearch(e.target.value)}
                  placeholder="Поиск заметок и дел: название, текст, дата..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-400 bg-white shadow-2xs text-slate-800 font-medium placeholder:text-slate-400 transition-all"
                />
                {tasksSearch && (
                  <button
                    type="button"
                    onClick={() => setTasksSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title="Очистить поиск"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Кнопка переключения вида в правом углу без надписей */}
              <button
                type="button"
                onClick={() => handleSetPersonalCardLayout(personalCardLayout === 'compact' ? 'expanded' : 'compact')}
                className={`p-2 rounded-xl border transition-all cursor-pointer shadow-2xs flex items-center justify-center shrink-0 ${
                  personalCardLayout === 'expanded'
                    ? 'bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300 shadow-xs'
                    : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-50 hover:border-purple-300'
                }`}
                title={
                  personalCardLayout === 'compact'
                    ? 'Растянутый на весь экран'
                    : 'Компактный'
                }
                aria-label="Переключить размещение карточек"
              >
                {personalCardLayout === 'compact' ? (
                  <LayoutGrid className="w-4 h-4" />
                ) : (
                  <StretchHorizontal className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {/* TAB CONTENT: CURRENT & COMPLETED TASKS (КОМПАКТНЫЙ РЕЖИМ VS РАСТЯНУТЫЙ НА ВЕСЬ ЭКРАН) */}
          {(activeListTab === 'current' || activeListTab === 'completed') && (
            <div className={personalCardLayout === 'compact' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-2.5'}>
              {(activeListTab === 'current' ? filteredCurrentTasks : filteredCompletedTasks).map((task) => {
                const isSelected = selectedTaskId === task.id;
                return (
                  <div
                    key={task.id}
                    onClick={() => setSelectedTaskId(isSelected ? null : task.id)}
                    onDoubleClick={() => handleOpenEditTask(task)}
                    className={`w-full p-3.5 sm:p-4 rounded-2xl border transition-all text-xs flex ${
                      personalCardLayout === 'compact'
                        ? 'flex-col justify-between items-stretch'
                        : 'items-center justify-between'
                    } gap-4 cursor-pointer select-none ${
                      isSelected
                        ? 'ring-2 ring-purple-600 bg-purple-50/90 border-purple-400 shadow-md scale-[1.003]'
                        : 'border-purple-200/80 bg-white hover:border-purple-300 shadow-2xs hover:shadow-xs'
                    }`}
                    title="Один клик — выделить и сменить цвет. Двойной клик — редактировать дело"
                  >
                    {/* Left: Checkbox & Info */}
                    <div className="flex items-center gap-3.5 flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={task.status === 'completed'}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => handleToggleComplete(task)}
                        className="w-4 h-4 rounded text-purple-600 focus:ring-purple-400 cursor-pointer accent-purple-600 shrink-0"
                        title="Отметить выполнение"
                      />

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span
                            className={`font-extrabold text-sm text-slate-900 ${
                              task.status === 'completed' ? 'line-through text-slate-400' : ''
                            }`}
                          >
                            {task.title}
                          </span>

                          {/* Immutable status: «фамилия учётной записи» */}
                          <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-100 text-purple-900 font-bold border border-purple-200">
                            {task.owner_surname || userSurname}
                          </span>

                          {task.task_date ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold font-mono flex items-center gap-1">
                              <Clock className="w-3 h-3 text-slate-400" />
                              <span>{task.task_date}</span>
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-purple-50 text-purple-800 font-semibold border border-purple-200 flex items-center gap-1">
                              <span>Без даты</span>
                            </span>
                          )}

                          {task.reminder_time_label && (
                            <span
                              className={`text-[10px] px-2 py-0.5 rounded-md font-bold flex items-center gap-1 border ${
                                task.reminder_fired
                                  ? 'bg-slate-100 text-slate-500 border-slate-200'
                                  : 'bg-amber-100 text-amber-950 border-amber-300'
                              }`}
                            >
                              <BellRing className="w-3 h-3 text-amber-600" />
                              <span>Сигнал: {task.reminder_time_label}</span>
                            </span>
                          )}

                          {task.status === 'completed' ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Выполнено</span>
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold">
                              В работе
                            </span>
                          )}
                        </div>

                        {task.description && (
                          <p className="text-slate-600 text-xs truncate">
                            {task.description}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Right: Actions */}
                    <div
                      className="flex items-center gap-2 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteTask(task)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Удалить запись (требуется подтверждение)"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {(activeListTab === 'current' ? filteredCurrentTasks : filteredCompletedTasks).length === 0 && (
                <div className="p-8 rounded-2xl border border-dashed border-purple-200 bg-white/70 text-center text-xs text-slate-500 space-y-2 col-span-full">
                  <p>
                    {tasksSearch.trim()
                      ? `По запросу «${tasksSearch}» записей не найдено.`
                      : activeListTab === 'current'
                      ? 'В вашем списке пока нет активных дел.'
                      : 'В вашем списке пока нет выполненных дел.'}
                  </p>
                  {activeListTab === 'current' && !tasksSearch.trim() && (
                    <button
                      onClick={() => handleOpenCreateTask()}
                      className="px-3.5 py-1.5 rounded-xl bg-purple-700 text-white font-bold inline-flex items-center gap-1 text-xs"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Сделать заметку</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* VIEW MODE: PHONEBOOK (ТЕЛЕФОННАЯ КНИГА РЯДОМ С «СДЕЛАТЬ ЗАМЕТКУ») */}
      {viewMode === 'phonebook' && (
        <div className="bg-white p-5 rounded-2xl border border-purple-200 shadow-xs space-y-4">
          {/* Top toolbar with search, compact toggle button, and Add Contact button */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pb-3 border-b border-purple-100">
            <div className="flex items-center gap-2 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-purple-500 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={phonebookSearch}
                  onChange={(e) => setPhonebookSearch(e.target.value)}
                  placeholder="Поиск по ФИО, телефону, организации, должности, адресу..."
                  className="w-full pl-9 pr-7 py-2 text-xs rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium bg-white"
                />
                {phonebookSearch && (
                  <button
                    type="button"
                    onClick={() => setPhonebookSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
                    title="Очистить поиск"
                  >
                    ✕
                  </button>
                )}
              </div>

              {/* Кнопка переключения вида в правом углу без надписей */}
              <button
                type="button"
                onClick={() => handleSetPersonalCardLayout(personalCardLayout === 'compact' ? 'expanded' : 'compact')}
                className={`p-2 rounded-xl border transition-all cursor-pointer shadow-2xs flex items-center justify-center shrink-0 ${
                  personalCardLayout === 'expanded'
                    ? 'bg-purple-700 text-white border-purple-800 ring-2 ring-purple-300 shadow-xs'
                    : 'bg-white text-purple-800 border-purple-200 hover:bg-purple-50 hover:border-purple-300'
                }`}
                title={
                  personalCardLayout === 'compact'
                    ? 'Растянутый на весь экран'
                    : 'Компактный'
                }
                aria-label="Переключить размещение карточек"
              >
                {personalCardLayout === 'compact' ? (
                  <LayoutGrid className="w-4 h-4" />
                ) : (
                  <StretchHorizontal className="w-4 h-4" />
                )}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 hidden sm:inline">
                Контактов: <strong>{myPeople.length}</strong>
              </span>
              <button
                onClick={handleOpenCreatePerson}
                className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Добавить контакт</span>
              </button>
            </div>
          </div>

          {/* Subtitle banner */}
          <div className="p-3 rounded-xl border border-purple-200 bg-purple-50/60 flex items-center justify-between text-xs">
            <span className="text-slate-600">
              Телефонная книга учётной записи <strong>{userSurname}</strong>. Контакты имеют статус <strong>«{userSurname}»</strong> и видны только вам.
            </span>
            <span className="font-bold text-purple-900 font-mono text-[11px]">
              {filteredPhonebook.length} {filteredPhonebook.length === 1 ? 'запись' : 'записей'}
            </span>
          </div>

          {/* Contacts list: compact grid vs expanded full-width rows */}
          <div className={personalCardLayout === 'compact' ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5' : 'space-y-2'}>
            {filteredPhonebook.map((p) => {
              const isSelected = selectedPersonId === p.id;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedPersonId(isSelected ? null : p.id)}
                  onDoubleClick={() => handleOpenEditPerson(p)}
                  className={`w-full p-3.5 sm:px-4 sm:py-3 rounded-2xl border transition-all text-xs flex ${
                    personalCardLayout === 'compact'
                      ? 'flex-col justify-between items-stretch'
                      : 'flex-col md:flex-row md:items-center justify-between'
                  } gap-3 cursor-pointer select-none ${
                    isSelected
                      ? 'ring-2 ring-purple-600 bg-purple-50/90 border-purple-400 shadow-md scale-[1.002]'
                      : 'border-purple-200/80 bg-white hover:border-purple-300 shadow-2xs hover:shadow-xs'
                  }`}
                  title="Один клик — выделить. Двойной клик — редактировать контакт"
                >
                  {/* Left: Contact Full Name & Account Badge */}
                  <div className="flex flex-col gap-1 sm:min-w-[240px]">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h4 className="font-extrabold text-sm text-slate-900">
                        {p.full_name}
                      </h4>
                      <span className="px-1.5 py-0.2 rounded-md bg-purple-100 text-purple-900 border border-purple-200 font-bold text-[9px] shrink-0">
                        {p.owner_surname || userSurname}
                      </span>
                    </div>

                    {/* Multiple names badge if more than 1 name */}
                    {p.full_names && p.full_names.length > 1 && (
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px] text-slate-600 pt-0.5">
                        <Users className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span className="text-[10px] text-purple-900 font-bold">Имена по адресу:</span>
                        {p.full_names.map((nm, nIdx) => (
                          <span
                            key={nIdx}
                            className="px-1.5 py-0.5 rounded-md bg-purple-50 text-purple-900 border border-purple-200 text-[10px] font-semibold"
                          >
                            {nm}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Middle: Address, Organization, Position & Notes */}
                  <div className="flex items-center gap-3 text-slate-600 flex-1 min-w-0 flex-wrap">
                    {p.residence_address && (
                      <span className="flex items-center gap-1 font-semibold text-slate-800 text-[11px] shrink-0">
                        <MapPin className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>{p.residence_address}</span>
                      </span>
                    )}
                    {p.organization && (
                      <span className="flex items-center gap-1 font-semibold text-purple-950 shrink-0">
                        <Building className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                        <span>{p.organization}</span>
                      </span>
                    )}
                    {p.position && (
                      <span className="flex items-center gap-1 text-slate-500 shrink-0">
                        <Briefcase className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{p.position}</span>
                      </span>
                    )}
                    {p.notes && (
                      <span className="hidden xl:inline text-slate-400 text-[11px] italic truncate max-w-xs">
                        ({p.notes})
                      </span>
                    )}
                  </div>

                  {/* Right: Phones & Actions */}
                  <div
                    className="flex items-center gap-2 shrink-0 flex-wrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {p.phones && p.phones.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {p.phones.map((phone, i) => {
                          const status = (p.phone_statuses && p.phone_statuses[i]) || 1;
                          return (
                            <PhoneBadgeDisplay
                              key={i}
                              phone={phone}
                              status={status}
                              currentUser={currentUser}
                              onUpdateStatus={(newStatus) => {
                                if (onUpdatePersonPhoneStatus) {
                                  onUpdatePersonPhoneStatus(p.id, i, newStatus);
                                }
                              }}
                              size="xs"
                            />
                          );
                        })}
                      </div>
                    )}

                    <div className="flex items-center gap-1 border-l border-purple-100 pl-2">
                      <button
                        onClick={() => handleOpenEditPerson(p)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-purple-700 hover:bg-purple-100 transition-colors"
                        title="Редактировать контакт"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeletePerson(p)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Удалить запись (требуется подтверждение)"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            {filteredPhonebook.length === 0 && (
              <div className="p-8 rounded-2xl border border-dashed border-purple-200 bg-white text-center text-xs text-slate-500 space-y-2">
                <p>
                  {phonebookSearch
                    ? 'По вашему запросу контакты не найдены.'
                    : 'В вашей телефонной книге пока нет записей.'}
                </p>
                <button
                  onClick={handleOpenCreatePerson}
                  className="px-3.5 py-1.5 rounded-xl bg-purple-700 text-white font-bold inline-flex items-center gap-1 text-xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Добавить контакт</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* CREATE / EDIT TASK MODAL */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center px-3 py-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl w-full max-w-[calc(100vw-24px)] sm:max-w-2xl h-[90vh] max-h-[90vh] p-3.5 sm:p-6 border border-purple-200 shadow-2xl space-y-3.5 sm:space-y-4 text-xs flex flex-col overflow-hidden box-border">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3 shrink-0">
              <div>
                <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">
                  Статус записи: {userSurname}
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  {editingTask ? 'Редактировать заметку' : 'Новая заметка'}
                </h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTask} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-1 space-y-3">
              {voiceError && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-semibold flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>{voiceError}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceError(null)}
                      className="text-amber-600 hover:text-amber-900 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                  {!canUseVoiceControl && onOpenWriteToAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsModalOpen(false);
                        onOpenWriteToAdmin();
                      }}
                      className="self-start px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[10px] cursor-pointer"
                    >
                      Написать администратору
                    </button>
                  )}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 block">
                    Название <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => toggleVoiceInput('title')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      listeningField === 'title'
                        ? 'bg-rose-600 text-white animate-pulse shadow-xs'
                        : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200'
                    }`}
                    title="Надиктовать название заметки голосом"
                  >
                    {listeningField === 'title' ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Остановить запись...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-purple-700" />
                        <span>Голосовой набор</span>
                      </>
                    )}
                  </button>
                </div>
                <input
                  type="text"
                  required
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  placeholder="Что нужно сделать..."
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 block">
                    Дата исполнения <span className="text-slate-400 font-normal text-[11px]">(необязательно)</span>
                  </label>
                  {taskDate && (
                    <button
                      type="button"
                      onClick={() => setTaskDate('')}
                      className="text-[10px] text-purple-700 hover:text-purple-900 font-semibold"
                    >
                      Очистить дату
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <input
                      type="date"
                      value={taskDate}
                      onChange={(e) => setTaskDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium bg-white"
                    />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={taskReminderTime}
                        onChange={(e) => setTaskReminderTime(e.target.value)}
                        title="Время звукового напоминания"
                        className="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium bg-white"
                      />
                    </div>
                  </div>
                </div>
                {taskReminderTime && (
                  <p className="text-[10px] text-amber-900 mt-1 font-bold bg-amber-50 px-2 py-1 rounded-md border border-amber-200 flex items-center gap-1">
                    <BellRing className="w-3 h-3 text-amber-600 shrink-0" />
                    <span>В {taskReminderTime} прозвучит звуковой сигнал-напоминание</span>
                  </p>
                )}
                {!taskDate && (
                  <p className="text-[10px] text-purple-700 mt-1 font-medium bg-purple-50 px-2 py-1 rounded-md border border-purple-200">
                    Заметка будет создана без даты и видна в разделе «Список заметок».
                  </p>
                )}
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Статус
                </label>
                <select
                  value={taskStatus}
                  onChange={(e) =>
                    setTaskStatus(e.target.value as 'pending' | 'in_progress' | 'completed')
                  }
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium bg-white"
                >
                  <option value="pending">В ожидании</option>
                  <option value="in_progress">В работе</option>
                  <option value="completed">Выполнено</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 block">
                    Описание / подробности
                  </label>
                  <button
                    type="button"
                    onClick={() => toggleVoiceInput('desc')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      listeningField === 'desc'
                        ? 'bg-rose-600 text-white animate-pulse shadow-xs'
                        : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200'
                    }`}
                    title="Надиктовать текст заметки голосом"
                  >
                    {listeningField === 'desc' ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Остановить запись...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-purple-700" />
                        <span>Голосовой набор</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={4}
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  placeholder="Дополнительные детали..."
                  className="w-full px-3 py-2 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium resize-none"
                />
                {listeningField && (
                  <p className="text-[10px] text-rose-600 font-bold mt-1 flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full bg-rose-600 animate-ping" />
                    <span>Говорите в микрофон — речь автоматически преобразуется в текст...</span>
                  </p>
                )}
              </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-purple-100 flex-wrap shrink-0">
                {editingTask ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteTask(editingTask)}
                    className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs text-xs"
                    title="Удалить запись из личного списка дел"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Удалить</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Сохранить</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT PERSONAL PERSON MODAL */}
      {isPersonModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center px-3 py-3 sm:p-4 overflow-hidden">
          <div className="bg-white rounded-2xl w-full max-w-[calc(100vw-24px)] sm:max-w-2xl h-[90vh] max-h-[90vh] p-3.5 sm:p-6 border border-purple-200 shadow-2xl space-y-3.5 sm:space-y-4 text-xs flex flex-col overflow-hidden box-border">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3 shrink-0">
              <div>
                <span className="text-[10px] font-bold text-purple-700 uppercase tracking-wider block">
                  Личный контакт ({userSurname})
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  {editingPerson ? 'Редактировать контакт' : 'Новый контакт в телефонную книгу'}
                </h3>
              </div>
              <button
                onClick={() => setIsPersonModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePerson} className="flex-1 min-h-0 flex flex-col overflow-hidden">
              <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden pr-1 space-y-3">
              {voiceError && (
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-semibold flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span>{voiceError}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceError(null)}
                      className="text-amber-600 hover:text-amber-900 font-bold"
                    >
                      ✕
                    </button>
                  </div>
                  {!canUseVoiceControl && onOpenWriteToAdmin && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsPersonModalOpen(false);
                        onOpenWriteToAdmin();
                      }}
                      className="self-start px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[10px] cursor-pointer"
                    >
                      Написать администратору
                    </button>
                  )}
                </div>
              )}

              {/* Имена / Жильцы по адресу (несколько имён на один адрес) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 block text-xs">
                    Имена / Проживающие по адресу <span className="text-rose-500">*</span>
                  </label>
                  <button
                    type="button"
                    onClick={handleAddPersonName}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 transition-colors cursor-pointer px-2 py-0.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200"
                  >
                    <Plus className="w-3 h-3 text-purple-700 stroke-[2.5]" />
                    <span>Добавить имя</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {personFullNames.map((name, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        required={idx === 0}
                        value={name}
                        onChange={(e) => handlePersonNameChange(idx, e.target.value)}
                        placeholder={
                          idx === 0
                            ? 'Иванов Иван Иванович (основное имя)'
                            : `Имя ${idx + 1} (родственник / совладелец)`
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 font-medium text-xs"
                      />
                      {personFullNames.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePersonName(idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                          title="Удалить это имя"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400">
                  На один адрес можно внести несколько имён (семья, совладельцы, контактные лица).
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">
                    Организация
                  </label>
                  <input
                    type="text"
                    value={personOrg}
                    onChange={(e) => setPersonOrg(e.target.value)}
                    placeholder="Компания / Участок"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
                <div className="min-w-0">
                  <label className="font-bold text-slate-700 block mb-1">
                    Кем работает / Должность
                  </label>
                  <input
                    type="text"
                    value={personPos}
                    onChange={(e) => setPersonPos(e.target.value)}
                    placeholder="Слесарь / Электрик"
                    className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">
                  Адрес
                </label>
                <input
                  type="text"
                  value={personAddress}
                  onChange={(e) => setPersonAddress(e.target.value)}
                  placeholder="ул. Ленина, д. 5, кв. 10"
                  className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300"
                />
              </div>

              {/* Номера телефонов (два и более) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="font-bold text-slate-700 block text-xs">
                    Номера телефонов
                  </label>
                  <button
                    type="button"
                    onClick={handleAddPersonPhone}
                    className="text-[11px] font-bold text-purple-700 hover:text-purple-900 flex items-center gap-1 transition-colors cursor-pointer px-2 py-0.5 rounded-lg bg-purple-50 hover:bg-purple-100 border border-purple-200"
                  >
                    <Plus className="w-3 h-3 text-purple-700 stroke-[2.5]" />
                    <span>Добавить номер</span>
                  </button>
                </div>

                <div className="space-y-1.5">
                  {personPhones.map((ph, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={ph}
                        onChange={(e) => handlePersonPhoneChange(idx, e.target.value)}
                        placeholder={
                          idx === 0
                            ? '+38 (0__) ___-__-__ (основной)'
                            : `Телефон ${idx + 1}`
                        }
                        className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 text-xs font-mono"
                      />
                      {personPhones.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemovePersonPhone(idx)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors shrink-0 cursor-pointer"
                          title="Удалить этот номер"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <p className="text-[10px] text-slate-400">
                  Можно вводить два и более номера (мобильный, домашний, дополнительный).
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700 block">
                    Заметки
                  </label>
                  <button
                    type="button"
                    onClick={() => toggleVoiceInput('personNotes')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                      listeningField === 'personNotes'
                        ? 'bg-rose-600 text-white animate-pulse shadow-xs'
                        : 'bg-purple-50 hover:bg-purple-100 text-purple-800 border border-purple-200'
                    }`}
                    title="Надиктовать заметку голосом"
                  >
                    {listeningField === 'personNotes' ? (
                      <>
                        <MicOff className="w-3.5 h-3.5" />
                        <span>Остановить запись...</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-purple-700" />
                        <span>Голосовой набор</span>
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={personNotes}
                  onChange={(e) => setPersonNotes(e.target.value)}
                  placeholder="Личные заметки..."
                  className="w-full px-3 py-1.5 rounded-xl border border-purple-200 focus:outline-none focus:ring-2 focus:ring-purple-300 resize-none"
                />
              </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 mt-2 border-t border-purple-100 flex-wrap shrink-0">
                {editingPerson ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDeletePerson(editingPerson)}
                    className="px-3 py-1.5 rounded-xl border border-rose-200 text-rose-600 hover:text-rose-700 hover:bg-rose-50 font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs text-xs"
                    title="Удалить контакт из телефонной книги"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Удалить контакт</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setIsPersonModalOpen(false)}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 font-bold"
                  >
                    Отмена
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold transition-all shadow-xs flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Сохранить контакт</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting Personal Task */}
      {confirmDeleteTask && (
        <div
          className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={() => setConfirmDeleteTask(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full border border-rose-200 shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-700 via-rose-600 to-red-800 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/15 border border-white/20 text-white shrink-0">
                  <Trash2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">
                    Удаление из личного списка дел
                  </h3>
                  <p className="text-[11px] text-white/80 mt-0.5">
                    Личный список: {userSurname}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmDeleteTask(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Отмена"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 text-xs">
              {/* Task Info Card */}
              <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-2">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      confirmDeleteTask.status === 'completed'
                        ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                        : confirmDeleteTask.status === 'in_progress'
                        ? 'bg-amber-100 text-amber-800 border-amber-300'
                        : 'bg-rose-100 text-rose-800 border-rose-300'
                    }`}
                  >
                    {confirmDeleteTask.status === 'completed'
                      ? 'Выполнено'
                      : confirmDeleteTask.status === 'in_progress'
                      ? 'В работе'
                      : 'В ожидании'}
                  </span>
                  {(confirmDeleteTask.task_date || confirmDeleteTask.reminder_time_label) && (
                    <span className="text-[11px] font-mono text-slate-500 flex items-center gap-1">
                      <CalendarIcon className="w-3 h-3 text-slate-400" />
                      <span>
                        {confirmDeleteTask.task_date || 'Без даты'}
                        {confirmDeleteTask.reminder_time_label ? ` · ${confirmDeleteTask.reminder_time_label}` : ''}
                      </span>
                    </span>
                  )}
                </div>

                <h4 className="font-extrabold text-sm text-slate-900 leading-snug">
                  {confirmDeleteTask.title}
                </h4>

                {confirmDeleteTask.description && (
                  <p className="text-slate-600 text-[11px] leading-relaxed line-clamp-3">
                    {confirmDeleteTask.description}
                  </p>
                )}
              </div>

              {/* Destructive Warning */}
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-xs text-amber-900">
                    Вы действительно хотите удалить эту запись/заявку?
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800">
                    Запись будет безвозвратно удалена из вашего личного списка дел.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTask(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Отмена
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDeleteTask(confirmDeleteTask.id);
                    if (editingTask?.id === confirmDeleteTask.id) {
                      setIsModalOpen(false);
                      setEditingTask(null);
                    }
                    setConfirmDeleteTask(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Да, удалить</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Deleting Personal Person */}
      {confirmDeletePerson && (
        <div
          className="fixed inset-0 z-70 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-150"
          onClick={() => setConfirmDeletePerson(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full border border-rose-200 shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-4 sm:p-5 bg-gradient-to-r from-rose-700 via-rose-600 to-red-800 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-white/15 border border-white/20 text-white shrink-0">
                  <Trash2 className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="font-extrabold text-base leading-tight">
                    Удаление контакта
                  </h3>
                  <p className="text-[11px] text-white/80 mt-0.5">
                    Телефонная книга: {userSurname}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmDeletePerson(null)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white/80 hover:text-white transition-colors cursor-pointer"
                title="Отмена"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-100 space-y-1.5">
                <h4 className="font-extrabold text-sm text-slate-900 leading-snug">
                  {confirmDeletePerson.full_name}
                </h4>
                {confirmDeletePerson.organization && (
                  <div className="text-[11px] text-slate-600 font-medium">
                    Организация: {confirmDeletePerson.organization}
                  </div>
                )}
                {confirmDeletePerson.residence_address && (
                  <div className="text-[11px] text-slate-600 font-medium">
                    Адрес: {confirmDeletePerson.residence_address}
                  </div>
                )}
                {confirmDeletePerson.phones && confirmDeletePerson.phones.length > 0 && (
                  <div className="text-[11px] text-purple-700 font-mono font-bold">
                    {confirmDeletePerson.phones.filter(Boolean).join(', ')}
                  </div>
                )}
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-2.5 leading-relaxed">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-xs text-amber-900">
                    Вы действительно хотите удалить контакт «{confirmDeletePerson.full_name}»?
                  </p>
                  <p className="mt-1 text-[11px] text-amber-800">
                    Запись будет удалена из вашей личной телефонной книги.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmDeletePerson(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
                >
                  Отмена
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onDeletePersonalPerson(confirmDeletePerson.id);
                    if (editingPerson?.id === confirmDeletePerson.id) {
                      setIsPersonModalOpen(false);
                      setEditingPerson(null);
                    }
                    setConfirmDeletePerson(null);
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Да, удалить</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
