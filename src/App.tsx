import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';
import {
  Users, CheckCircle2, Clock, Award, Plus, Trash2, X,
  LogOut, Shield, UserCheck, BarChart3, ListChecks, AlertCircle,
  KeyRound, FileText, CheckSquare, Search,
  UserPlus, RefreshCw, Target,
  Sparkles, TrendingUp, Activity, ShieldCheck, ArrowLeft, Cloud,
  FileSpreadsheet, Download
} from 'lucide-react';

// --- חיבור ל-Firebase שלך (ojt-control) ---
const firebaseConfig = {
  apiKey: 'AIzaSyBprX_fGomzg_sws6fr2GtQWBf8Yn46prw',
  authDomain: 'ojt-control.firebaseapp.com',
  projectId: 'ojt-control',
  storageBucket: 'ojt-control.firebasestorage.app',
  messagingSenderId: '652963082398',
  appId: '1:652963082398:web:1b22cb8cb0693f06f6cb8f',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const STATE_DOC_REF = doc(db, 'ojt_system', 'main_state');

// --- נתוני ברירת מחדל להפעלה ראשונה ---
const INITIAL_USERS = [
  {
    id: 'u1',
    firstName: 'סהר',
    lastName: 'צור',
    password: 'admin',
    role: 'admin',
    mustChangePassword: false,
  },
  {
    id: 'u2',
    firstName: 'דניאל',
    lastName: 'לוי',
    password: '123',
    role: 'mentor',
    mustChangePassword: false,
  },
  {
    id: 'u3',
    firstName: 'מיכל',
    lastName: 'כהן',
    password: '123',
    role: 'mentor',
    mustChangePassword: false,
  },
];

const INITIAL_TRAINEES = [
  {
    id: 't1',
    firstName: 'עומר',
    lastName: 'אברהם',
    roleTitle: 'טכנאי ייצור ובדיקות',
    mentorId: 'u2',
    startDate: '2026-11-10',
    targetDays: 30,
    status: 'active',
  },
  {
    id: 't2',
    firstName: 'נועה',
    lastName: 'ברק',
    roleTitle: 'מבקרת איכות',
    mentorId: 'u2',
    startDate: '2026-11-18',
    targetDays: 30,
    status: 'active',
  },
  {
    id: 't3',
    firstName: 'איתי',
    lastName: 'גולן',
    roleTitle: 'טכנאי הרכבות',
    mentorId: 'u3',
    startDate: '2026-11-01',
    targetDays: 30,
    status: 'active',
  },
];

const INITIAL_TEMPLATE = [
  {
    id: 'topic-1',
    title: 'למידה עיונית והיכרות מקצועית',
    goal: 'העובד יכיר את סביבת העבודה, כלי עבודה, מערכות ונהלי בטיחות בסיסיים',
    subtopics: [
      {
        id: 'sub-1-1',
        title: 'קליטה, בטיחות והתנהלות',
        items: [
          {
            id: 'item-1',
            text: 'היכרות עם מפת המפעל, יציאות חירום, עמדות כיבוי אש ונקודות ריכוז',
            type: 'checkbox',
          },
          {
            id: 'item-2',
            text: 'קבלת ציוד מגן אישי (משקפי מגן, נעלי בטיחות, אטמים) והסבר על חובת שימוש',
            type: 'checkbox_note',
          },
          {
            id: 'item-3',
            text: 'הסבר על מערכת דיווח נוכחות, הפסקות ונהלי משמעת',
            type: 'checkbox',
          },
        ],
      },
      {
        id: 'sub-1-2',
        title: 'הכרת כלי עבודה ומערכות מידע',
        items: [
          {
            id: 'item-4',
            text: 'התחברות לעמדת המחשב, מערכת ה-ERP ופורטל הנהלים',
            type: 'checkbox',
          },
          {
            id: 'item-5',
            text: 'אילו כלי מדידה מכוילים נדרשים לעבודה השוטפת בעמדה וכיצד מוודאים תוקף כיול?',
            type: 'qa',
          },
        ],
      },
    ],
  },
  {
    id: 'topic-2',
    title: 'הכשרה מעשית בעמדת העבודה (OJT)',
    goal: 'העובד יבצע את פעולות הליבה בעמדה באופן עצמאי, מדויק וללא שגיאות',
    subtopics: [
      {
        id: 'sub-2-1',
        title: 'קריאת שרטוטים והוראות עבודה',
        items: [
          {
            id: 'item-6',
            text: 'איתור מהדורה עדכנית של הוראת העבודה (WI) בתיק ייצור',
            type: 'checkbox',
          },
          {
            id: 'item-7',
            text: 'זיהוי רכיבים קריטיים ודגשי הרכבה למניעת הרכבות הפוכות',
            type: 'checkbox_note',
          },
        ],
      },
      {
        id: 'sub-2-2',
        title: 'ביצוע עצמאי ובקרת איכות עצמית',
        items: [
          {
            id: 'item-8',
            text: 'ביצוע הרכבה מלאה תחת השגחת חונך (3 מחזורים תקינים ברצף)',
            type: 'checkbox_note',
          },
          {
            id: 'item-9',
            text: 'ציין נקודת תורפה או אתגר מרכזי שהנחנך התמודד איתו וכיצד נפתר:',
            type: 'qa',
          },
        ],
      },
    ],
  },
];

const INITIAL_PROGRESS: Record<string, any> = {
  t1: {
    'item-1': { checked: true, note: '', answer: '', updatedAt: '2026-11-11' },
    'item-2': {
      checked: true,
      note: 'נופקו משקפיים ונעליים במידה 43',
      answer: '',
      updatedAt: '2026-11-11',
    },
    'item-3': { checked: true, note: '', answer: '', updatedAt: '2026-11-12' },
    'item-4': { checked: true, note: '', answer: '', updatedAt: '2026-11-14' },
    'item-5': {
      checked: false,
      note: '',
      answer:
        'קליבר דיגיטלי ומד מומנט - בדיקת מדבקת תוקף כיול ירוקה לפני תחילת משמרת.',
      updatedAt: '2026-11-15',
    },
    'item-6': { checked: true, note: '', answer: '', updatedAt: '2026-11-18' },
  },
  t2: {
    'item-1': { checked: true, note: '', answer: '', updatedAt: '2026-11-19' },
    'item-2': {
      checked: false,
      note: 'ממתין לאספקת נעלי בטיחות מהמחסן',
      answer: '',
      updatedAt: '2026-11-19',
    },
  },
  t3: {
    'item-1': { checked: true, note: '', answer: '', updatedAt: '2026-11-02' },
    'item-2': {
      checked: true,
      note: 'בוצע במלואו',
      answer: '',
      updatedAt: '2026-11-02',
    },
    'item-3': { checked: true, note: '', answer: '', updatedAt: '2026-11-03' },
    'item-4': { checked: true, note: '', answer: '', updatedAt: '2026-11-04' },
    'item-5': {
      checked: false,
      note: '',
      answer: 'רב-מודד דיגיטלי וספק כוח מכויל.',
      updatedAt: '2026-11-05',
    },
    'item-6': { checked: true, note: '', answer: '', updatedAt: '2026-11-08' },
    'item-7': {
      checked: true,
      note: 'תורגל זיהוי קוטביות ומחברים',
      answer: '',
      updatedAt: '2026-11-10',
    },
    'item-8': {
      checked: true,
      note: 'עבר 3 מחזורים ללא הערות',
      answer: '',
      updatedAt: '2026-11-14',
    },
  },
};

export default function App() {
  const [users, setUsers] = useState<any[]>(INITIAL_USERS);
  const [trainees, setTrainees] = useState<any[]>(INITIAL_TRAINEES);
  const
