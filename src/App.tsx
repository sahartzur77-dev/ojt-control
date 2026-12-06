import React, { useState, useEffect, useMemo } from 'react';
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore, doc, setDoc, onSnapshot } from 'firebase/firestore';
import {
  getAuth,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  updatePassword,
  sendPasswordResetEmail,
} from 'firebase/auth';
import {
  Users, CheckCircle2, Clock, Award, Plus, Trash2, X,
  LogOut, Shield, UserCheck, BarChart3, ListChecks, AlertCircle,
  KeyRound, FileText, CheckSquare, Search,
  UserPlus, RefreshCw, Target,
  Sparkles, TrendingUp, Activity, ShieldCheck, ArrowLeft, Cloud,
  FileSpreadsheet, Download, Mail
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

const app = getApps().find((a) => a.name === '[DEFAULT]') || initializeApp(firebaseConfig);
const secondaryApp =
  getApps().find((a) => a.name === 'SecondaryAdminApp') ||
  initializeApp(firebaseConfig, 'SecondaryAdminApp');

const db = getFirestore(app);
const auth = getAuth(app);
const secondaryAuth = getAuth(secondaryApp);
const STATE_DOC_REF = doc(db, 'ojt_system', 'main_state');

// --- נתוני ברירת מחדל להפעלה ראשונה ---
const INITIAL_USERS = [
  {
    id: 'u1',
    firstName: 'סהר',
    lastName: 'צור',
    email: 'sahartzur77@gmail.com',
    role: 'admin',
    mustChangePassword: false,
  },
];

const INITIAL_TRAINEES = [
  {
    id: 't1',
    firstName: 'עומר',
    lastName: 'אברהם',
    roleTitle: 'טכנאי ייצור ובדיקות',
    mentorId: 'u1',
    startDate: '2026-11-10',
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

const INITIAL_PROGRESS: Record<string, any> = {};

export default function App() {
  const [authUser, setAuthUser] = useState<any>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);

  const [users, setUsers] = useState<any[]>(INITIAL_USERS);
  const [trainees, setTrainees] = useState<any[]>(INITIAL_TRAINEES);
  const [template, setTemplate] = useState<any[]>(INITIAL_TEMPLATE);
  const [progress, setProgress] = useState<Record<string, any>>(INITIAL_PROGRESS);
  const [isLoadingCloud, setIsLoadingCloud] = useState(false);
  const [cloudSynced, setCloudSynced] = useState(false);

  // האזנה למצב האימות מול Firebase Authentication
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (firebaseUser) => {
      setAuthUser(firebaseUser);
      setIsCheckingAuth(false);
    });
    return () => unsubAuth();
  }, []);

  // סנכרון בזמן אמת מול Firebase Firestore (מופעל רק לאחר התחברות מאומתת)
  useEffect(() => {
    if (!authUser) {
      setIsLoadingCloud(false);
      return;
    }

    setIsLoadingCloud(true);
    const unsubscribe = onSnapshot(
      STATE_DOC_REF,
      async (snapshot) => {
        if (snapshot.exists()) {
          const data = snapshot.data();
          let loadedUsers = data.users || INITIAL_USERS;

          // שיוך אוטומטי של המייל sahartzur77@gmail.com למשתמש המנהל סהר צור במידה וחסר מייל
          const hasAdminEmail = loadedUsers.some(
            (u: any) =>
              u.email &&
              u.email.toLowerCase() === 'sahartzur77@gmail.com'
          );
          if (!hasAdminEmail) {
            const adminIdx = loadedUsers.findIndex(
              (u: any) => u.role === 'admin'
            );
            if (adminIdx !== -1) {
              loadedUsers = loadedUsers.map((u: any, idx: number) =>
                idx === adminIdx
                  ? { ...u, email: 'sahartzur77@gmail.com', mustChangePassword: false }
                  : u
              );
              await setDoc(STATE_DOC_REF, {
                users: loadedUsers,
                trainees: data.trainees || INITIAL_TRAINEES,
                template: data.template || INITIAL_TEMPLATE,
                progress: data.progress || INITIAL_PROGRESS,
              });
            }
          }

          setUsers(loadedUsers);
          if (data.trainees) setTrainees(data.trainees);
          if (data.template) setTemplate(data.template);
          if (data.progress) setProgress(data.progress);
          setCloudSynced(true);
          setIsLoadingCloud(false);
        } else {
          await setDoc(STATE_DOC_REF, {
            users: INITIAL_USERS,
            trainees: INITIAL_TRAINEES,
            template: INITIAL_TEMPLATE,
            progress: INITIAL_PROGRESS,
          });
          setCloudSynced(true);
          setIsLoadingCloud(false);
        }
      },
      (error) => {
        console.error('Firebase sync error:', error);
        setIsLoadingCloud(false);
      }
    );

    return () => unsubscribe();
  }, [authUser]);

  // פונקציית עזר לשמירת כל שינוי ישירות לענן
  const syncToCloud = async (newState: {
    users?: any[];
    trainees?: any[];
    template?: any[];
    progress?: Record<string, any>;
  }) => {
    const payload = {
      users: newState.users ?? users,
      trainees: newState.trainees ?? trainees,
      template: newState.template ?? template,
      progress: newState.progress ?? progress,
    };
    if (newState.users) setUsers(newState.users);
    if (newState.trainees) setTrainees(newState.trainees);
    if (newState.template) setTemplate(newState.template);
    if (newState.progress) setProgress(newState.progress);

    try {
      await setDoc(STATE_DOC_REF, payload);
      setCloudSynced(true);
    } catch (err) {
      console.error('Failed to save to cloud:', err);
      setCloudSynced(false);
    }
  };

  // זיהוי פרופיל המשתמש המחובר לפי כתובת המייל המאומתת
  const currentUser = useMemo(() => {
    if (!authUser || !authUser.email) return null;
    const emailLower = authUser.email.toLowerCase();
    const matched = users.find(
      (u) => u.email && u.email.toLowerCase() === emailLower
    );
    if (matched) return matched;
    if (emailLower === 'sahartzur77@gmail.com') {
      return {
        id: 'u1',
        firstName: 'סהר',
        lastName: 'צור',
        email: 'sahartzur77@gmail.com',
        role: 'admin',
        mustChangePassword: false,
      };
    }
    return null;
  }, [authUser, users]);

  // --- ניהול התחברות ---
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // --- שינוי סיסמה ראשונית ---
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwChangeError, setPwChangeError] = useState('');
  const [isUpdatingPw, setIsUpdatingPw] = useState(false);

  // --- ניווט בלשוניות ---
  const [adminTab, setAdminTab] = useState('dashboard');
  const [mentorTab, setMentorTab] = useState('dashboard');

  // --- בחירת נחנך (חונך) ---
  const [selectedTraineeId, setSelectedTraineeId] = useState('');

  useEffect(() => {
    if (currentUser && currentUser.role === 'mentor') {
      const myTrainees = trainees.filter((t) => t.mentorId === currentUser.id);
      if (myTrainees.length > 0 && !myTrainees.some((t) => t.id === selectedTraineeId)) {
        setSelectedTraineeId(myTrainees[0].id);
      }
    }
  }, [currentUser, trainees, selectedTraineeId]);

  // --- סינון וחיפוש (מנהל) ---
  const [filterMentor, setFilterMentor] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [adminViewMode, setAdminViewMode] = useState('both');

  // --- טפסי מנהל ---
  const [newUserForm, setNewUserForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    role: 'mentor',
  });
  const [userActionStatus, setUserActionStatus] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  const [newTraineeForm, setNewTraineeForm] = useState({
    firstName: '',
    lastName: '',
    roleTitle: '',
    mentorId: '',
    targetDays: 30,
  });
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicGoal, setNewTopicGoal] = useState('');

  const allChecklistItems = useMemo(() => {
    const list: any[] = [];
    template.forEach((topic, tIdx) => {
      topic.subtopics.forEach((sub: any, sIdx: number) => {
        sub.items.forEach((item: any, iIdx: number) => {
          list.push({
            ...item,
            topicId: topic.id,
            topicTitle: topic.title,
            topicNumber: tIdx + 1,
            subtopicId: sub.id,
            subtopicTitle: sub.title,
            subtopicNumber: `${tIdx + 1}.${sIdx + 1}`,
            itemNumber: `${tIdx + 1}.${sIdx + 1}.${iIdx + 1}`,
          });
        });
      });
    });
    return list;
  }, [template]);

  const isItemCompleted = (traineeId: string, item: any) => {
    const entry = progress[traineeId]?.[item.id];
    if (!entry) return false;
    if (item.type === 'checkbox') return Boolean(entry.checked);
    if (item.type === 'qa')
      return Boolean(entry.answer && entry.answer.trim().length > 0);
    if (item.type === 'checkbox_note')
      return Boolean(
        entry.checked && entry.note && entry.note.trim().length > 0
      );
    return false;
  };

  const getTraineeStats = (trainee: any) => {
    const total = allChecklistItems.length;
    const completedItems = allChecklistItems.filter((item) =>
      isItemCompleted(trainee.id, item)
    );
    const missingItems = allChecklistItems.filter(
      (item) => !isItemCompleted(trainee.id, item)
    );
    const percent =
      total === 0 ? 0 : Math.round((completedItems.length / total) * 100);

    const start = new Date(trainee.startDate);
    const now = new Date();
    const daysElapsed = Math.max(
      1,
      Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
    );
    const expectedPercent = Math.min(
      100,
      Math.round((daysElapsed / (trainee.targetDays || 30)) * 100)
    );

    let paceStatus = 'on_track';
    if (percent === 100) paceStatus = 'completed';
    else if (percent + 15 < expectedPercent) paceStatus = 'delayed';

    const traineeEntries = Object.values(progress[trainee.id] || {});
    const dates = traineeEntries
      .map((e: any) => e.updatedAt)
      .filter(Boolean)
      .sort();
    const lastActivity =
      dates.length > 0 ? dates[dates.length - 1] : trainee.startDate;

    return {
      total,
      completedCount: completedItems.length,
      completedItems,
      missingItems,
      percent,
      daysElapsed,
      expectedPercent,
      paceStatus,
      lastActivity,
    };
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setIsLoggingIn(true);
    try {
      await signInWithEmailAndPassword(
        auth,
        loginEmail.trim(),
        loginPassword
      );
    } catch (err: any) {
      console.error('Login error:', err);
      if (
        err.code === 'auth/invalid-credential' ||
        err.code === 'auth/user-not-found' ||
        err.code === 'auth/wrong-password'
      ) {
        setLoginError('כתובת המייל או הסיסמה שגויים. אנא נסה שנית.');
      } else if (err.code === 'auth/too-many-requests') {
        setLoginError('בוצעו יותר מדי ניסיונות התחברות. המתן מספר דקות ונסה שוב.');
      } else {
        setLoginError('שגיאה בהתחברות למערכת. ודא שפרטי הגישה תקינים.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleChangeFirstPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwChangeError('');
    if (newPassword.length < 6) {
      setPwChangeError('הסיסמה החדשה חייבת להכיל לפחות 6 תווים.');
      return;
    }
    if (newPassword === '123456') {
      setPwChangeError(
        'לא ניתן לבחור בסיסמה הראשונית 123456. אנא בחר סיסמה אישית חדשה.'
      );
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwChangeError('הסיסמאות אינן תואמות.');
      return;
    }
    if (!auth.currentUser || !currentUser) return;

    setIsUpdatingPw(true);
    try {
      await updatePassword(auth.currentUser, newPassword);
      const updatedUsers = users.map((u) =>
        u.id === currentUser.id ? { ...u, mustChangePassword: false } : u
      );
      await syncToCloud({ users: updatedUsers });
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      console.error('Update password error:', err);
      if (err.code === 'auth/requires-recent-login') {
        setPwChangeError('פג תוקף החיבור. אנא התנתק והתחבר מחדש כדי לעדכן סיסמה.');
      } else {
        setPwChangeError('אירעה שגיאה בעדכון הסיסמה. נסה שנית.');
      }
    } finally {
      setIsUpdatingPw(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setLoginEmail('');
    setLoginPassword('');
    setLoginError('');
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setUserActionStatus(null);
    const firstName = newUserForm.firstName.trim();
    const lastName = newUserForm.lastName.trim();
    const email = newUserForm.email.trim().toLowerCase();

    if (!firstName || !lastName || !email) return;

    if (users.some((u) => u.email && u.email.toLowerCase() === email)) {
      setUserActionStatus({
        type: 'error',
        message: 'כתובת מייל זו כבר רשומה במערכת.',
      });
      return;
    }

    setIsCreatingUser(true);
    try {
      // יצירת החשבון ב-Firebase Authentication דרך מופע משני כדי לשמור על חיבור המנהל
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        '123456'
      );
      await signOut(secondaryAuth);

      const newUser = {
        id: 'u-' + Date.now(),
        uid: cred.user.uid,
        firstName,
        lastName,
        email,
        role: newUserForm.role,
        mustChangePassword: true,
      };
      await syncToCloud({ users: [...users, newUser] });
      setNewUserForm({ firstName: '', lastName: '', email: '', role: 'mentor' });
      setUserActionStatus({
        type: 'success',
        message: `המשתמש ${firstName} ${lastName} נוצר בהצלחה! סיסמה ראשונית: 123456`,
      });
    } catch (err: any) {
      console.error('Create user error:', err);
      if (err.code === 'auth/email-already-in-use') {
        const newUser = {
          id: 'u-' + Date.now(),
          firstName,
          lastName,
          email,
          role: newUserForm.role,
          mustChangePassword: false,
        };
        await syncToCloud({ users: [...users, newUser] });
        setNewUserForm({ firstName: '', lastName: '', email: '', role: 'mentor' });
        setUserActionStatus({
          type: 'success',
          message: `המשתמש ${firstName} ${lastName} קושר לחשבון הקיים ב-Firebase.`,
        });
      } else if (err.code === 'auth/invalid-email') {
        setUserActionStatus({
          type: 'error',
          message: 'כתובת המייל שהוזנה אינה תקינה.',
        });
      } else {
        setUserActionStatus({
          type: 'error',
          message: 'שגיאה ביצירת המשתמש ב-Firebase. ודא שהמייל תקין.',
        });
      }
    } finally {
      setIsCreatingUser(false);
    }
  };

  const handleSendPasswordReset = async (user: any) => {
    setUserActionStatus(null);
    if (!user.email) {
      setUserActionStatus({
        type: 'error',
        message: 'למשתמש זה לא מוגדרת כתובת מייל.',
      });
      return;
    }
    try {
      await sendPasswordResetEmail(auth, user.email);
      setUserActionStatus({
        type: 'success',
        message: `קישור לאיפוס סיסמה נשלח לכתובת ${user.email}`,
      });
    } catch (err) {
      console.error('Reset email error:', err);
      setUserActionStatus({
        type: 'error',
        message: 'שגיאה בשליחת מייל איפוס סיסמה.',
      });
    }
  };

  const handleDeleteUser = (userId: string) => {
    if (currentUser && userId === currentUser.id) return;
    syncToCloud({ users: users.filter((u) => u.id !== userId) });
  };

  const handleAddTrainee = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !newTraineeForm.firstName.trim() ||
      !newTraineeForm.lastName.trim() ||
      !newTraineeForm.mentorId
    )
      return;
    const newTrainee = {
      id: 't-' + Date.now(),
      firstName: newTraineeForm.firstName.trim(),
      lastName: newTraineeForm.lastName.trim(),
      roleTitle: newTraineeForm.roleTitle.trim() || 'עובד חדש',
      mentorId: newTraineeForm.mentorId,
      startDate: new Date().toISOString().split('T')[0],
      targetDays: Number(newTraineeForm.targetDays) || 30,
      status: 'active',
    };
    syncToCloud({ trainees: [...trainees, newTrainee] });
    setNewTraineeForm({
      firstName: '',
      lastName: '',
      roleTitle: '',
      mentorId: '',
      targetDays: 30,
    });
  };

  const handleReassignTrainee = (traineeId: string, newMentorId: string) => {
    const updated = trainees.map((t) =>
      t.id === traineeId ? { ...t, mentorId: newMentorId } : t
    );
    syncToCloud({ trainees: updated });
  };

  const handleDeleteTrainee = (traineeId: string) => {
    syncToCloud({ trainees: trainees.filter((t) => t.id !== traineeId) });
  };

  const addTopic = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicTitle.trim()) return;
    const updated = [
      ...template,
      {
        id: 'topic-' + Date.now(),
        title: newTopicTitle.trim(),
        goal: newTopicGoal.trim(),
        subtopics: [],
      },
    ];
    syncToCloud({ template: updated });
    setNewTopicTitle('');
    setNewTopicGoal('');
  };

  const updateTopicField = (topicId: string, field: string, value: string) => {
    const updated = template.map((t) =>
      t.id === topicId ? { ...t, [field]: value } : t
    );
    syncToCloud({ template: updated });
  };

  const deleteTopic = (topicId: string) => {
    syncToCloud({ template: template.filter((t) => t.id !== topicId) });
  };

  const addSubtopic = (topicId: string, title: string) => {
    if (!title.trim()) return;
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: [
          ...t.subtopics,
          { id: 'sub-' + Date.now(), title: title.trim(), items: [] },
        ],
      };
    });
    syncToCloud({ template: updated });
  };

  const updateSubtopicTitle = (
    topicId: string,
    subId: string,
    title: string
  ) => {
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: t.subtopics.map((s: any) =>
          s.id === subId ? { ...s, title } : s
        ),
      };
    });
    syncToCloud({ template: updated });
  };

  const deleteSubtopic = (topicId: string, subId: string) => {
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: t.subtopics.filter((s: any) => s.id !== subId),
      };
    });
    syncToCloud({ template: updated });
  };

  const addChecklistItem = (
    topicId: string,
    subId: string,
    text: string,
    type: string
  ) => {
    if (!text.trim()) return;
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: t.subtopics.map((s: any) => {
          if (s.id !== subId) return s;
          return {
            ...s,
            items: [
              ...s.items,
              { id: 'item-' + Date.now(), text: text.trim(), type },
            ],
          };
        }),
      };
    });
    syncToCloud({ template: updated });
  };

  const updateChecklistItem = (
    topicId: string,
    subId: string,
    itemId: string,
    field: string,
    value: string
  ) => {
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: t.subtopics.map((s: any) => {
          if (s.id !== subId) return s;
          return {
            ...s,
            items: s.items.map((i: any) =>
              i.id === itemId ? { ...i, [field]: value } : i
            ),
          };
        }),
      };
    });
    syncToCloud({ template: updated });
  };

  const deleteChecklistItem = (
    topicId: string,
    subId: string,
    itemId: string
  ) => {
    const updated = template.map((t) => {
      if (t.id !== topicId) return t;
      return {
        ...t,
        subtopics: t.subtopics.map((s: any) => {
          if (s.id !== subId) return s;
          return { ...s, items: s.items.filter((i: any) => i.id !== itemId) };
        }),
      };
    });
    syncToCloud({ template: updated });
  };

  const updateTraineeProgress = (
    traineeId: string,
    itemId: string,
    patch: any
  ) => {
    const today = new Date().toISOString().split('T')[0];
    const currentItem = progress[traineeId]?.[itemId] || {
      checked: false,
      note: '',
      answer: '',
    };
    const updatedProgress = {
      ...progress,
      [traineeId]: {
        ...(progress[traineeId] || {}),
        [itemId]: {
          ...currentItem,
          ...patch,
          updatedAt: today,
        },
      },
    };
    syncToCloud({ progress: updatedProgress });
  };

  if (isCheckingAuth || (authUser && isLoadingCloud)) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-white gap-4"
      >
        <div className="w-12 h-12 border-4 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
        <p className="text-lg font-bold">
          מאמת הרשאות מול Firebase וטוען נתוני חניכה...
        </p>
      </div>
    );
  }

  if (!authUser) {
    return (
      <div
        dir="rtl"
        lang="he"
        className="min-h-screen bg-slate-950 flex items-center justify-center p-4 sm:p-6 lg:p-8 font-sans relative overflow-hidden"
      >
        <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-indigo-600/20 rounded-full blur-[120px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[450px] h-[450px] bg-cyan-500/15 rounded-full blur-[110px] pointer-events-none" />

        <div className="max-w-5xl w-full bg-white rounded-3xl shadow-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 relative z-10 border border-slate-800/40">
          <div className="lg:col-span-7 bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white p-6 sm:p-10 flex flex-col justify-between relative overflow-hidden">
            <div
              className="absolute inset-0 opacity-10 pointer-events-none"
              style={{
                backgroundImage:
                  'radial-gradient(#38bdf8 1px, transparent 1px)',
                backgroundSize: '22px 22px',
              }}
            />

            <div className="relative z-10">
              <div className="inline-flex items-center gap-2 bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 px-3.5 py-1.5 rounded-full text-xs font-bold tracking-wide mb-5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>פלטפורמת OJT חכמה • גישה מאובטחת למורשים בלבד</span>
              </div>

              <h1 className="text-3xl sm:text-4xl font-black leading-tight tracking-tight text-white">
                מערכת ניהול ובקרת
                <span className="block text-transparent bg-clip-text bg-gradient-to-l from-cyan-400 via-sky-300 to-emerald-400 mt-1">
                  תהליכי חניכה
                </span>
              </h1>
              <p className="text-slate-300 text-sm sm:text-base mt-3 max-w-md leading-relaxed">
                הובלת עובדים חדשים לעצמאות מקצועית מלאה באמצעות צ׳קליסט מובנה,
                מעקב חונכים בשטח ובקרת ביצועים חיה.
              </p>
            </div>

            <div className="relative z-10 my-7" dir="rtl">
              <div className="bg-slate-800/60 backdrop-blur-md border border-slate-700/70 rounded-2xl p-4 sm:p-5 shadow-xl">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-cyan-400" />
                    <span>זרימת תהליך ההסמכה והבקרה</span>
                  </span>
                  <span className="text-[11px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-semibold">
                    הצפנה ואימות ענן
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-3" dir="rtl">
                  <div className="bg-slate-900/90 border border-sky-400/50 rounded-2xl p-3.5 text-center flex flex-col items-center justify-center shadow-sm">
                    <div className="w-9 h-9 rounded-full bg-sky-500/20 text-sky-400 flex items-center justify-center mb-2">
                      <ListChecks className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-slate-50 leading-snug" dir="rtl">
                      1. תכנון ובקרה
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-tight" dir="rtl">
                      הגדרת יעדי חניכה
                    </p>
                  </div>

                  <div className="bg-slate-900/90 border border-indigo-400/50 rounded-2xl p-3.5 text-center flex flex-col items-center justify-center shadow-sm">
                    <div className="w-9 h-9 rounded-full bg-indigo-500/25 text-indigo-300 flex items-center justify-center mb-2">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-slate-50 leading-snug" dir="rtl">
                      2. חניכה בשטח
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-tight" dir="rtl">
                      ביצוע ותיעוד רציף
                    </p>
                  </div>

                  <div className="bg-slate-900/90 border border-emerald-400/50 rounded-2xl p-3.5 text-center flex flex-col items-center justify-center shadow-sm">
                    <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-2">
                      <BarChart3 className="w-5 h-5" />
                    </div>
                    <p className="text-xs font-extrabold text-slate-50 leading-snug" dir="rtl">
                      3. הסמכה ומדדים
                    </p>
                    <p className="text-[11px] text-slate-400 mt-1 leading-tight" dir="rtl">
                      שיקוף אחוזי ביצוע
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-x-reverse divide-slate-700/80 bg-slate-900/85 border border-slate-700/80 rounded-xl py-2.5 px-2 text-center" dir="rtl">
                  <div className="px-1.5">
                    <p className="text-xs font-extrabold text-sky-400">100% שקיפות</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">איתור פערים בזמן אמת</p>
                  </div>
                  <div className="px-1.5">
                    <p className="text-xs font-extrabold text-indigo-300">צ׳קליסט מובנה</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">אימות ביצוע ושאלות הבנה</p>
                  </div>
                  <div className="px-1.5">
                    <p className="text-xs font-extrabold text-emerald-400">מדדי KPI</p>
                    <p className="text-[10px] text-slate-400 mt-0.5">קצב התקדמות וזמן ממוצע</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>אימות משתמשים מאובטח ברמת שרת</span>
              </div>
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                <span>דשבורד ניהולי לחונכים ולמנהלים</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 p-8 sm:p-10 bg-white flex flex-col justify-center">
            <div className="mb-7">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-lg shadow-indigo-500/25 mb-4">
                <Award className="w-6 h-6" />
              </div>
              <h2 className="text-2xl font-extrabold text-slate-900">
                כניסה מאובטחת למערכת
              </h2>
              <p className="text-slate-500 text-sm mt-1">
                הזן את כתובת המייל והסיסמה שהוגדרו עבורך על ידי המנהל
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  כתובת אימייל
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute right-3.5 top-3" />
                  <input
                    type="email"
                    required
                    dir="ltr"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="name@company.com"
                    className="w-full pr-10 pl-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm text-left transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  סיסמה
                </label>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none text-sm transition"
                />
                <p className="text-[11px] text-slate-400 mt-1.5">
                  בכניסה ראשונה יש להזין את הסיסמה הראשונית 123456
                </p>
              </div>

              {loginError && (
                <div className="flex items-center gap-2 text-red-600 bg-red-50 border border-red-200 p-3 rounded-xl text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full bg-gradient-to-l from-indigo-600 to-blue-600 hover:from-indigo-700 hover:to-blue-700 disabled:opacity-60 text-white font-bold py-3 rounded-xl transition shadow-lg shadow-indigo-600/25 flex items-center justify-center gap-2 text-sm cursor-pointer"
              >
                <span>{isLoggingIn ? 'מאמת פרטים...' : 'התחברות למערכת'}</span>
                <ArrowLeft className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // במקרה שמשתמש קיים ב-Firebase Auth אך הוסר מרשימת המורשים באפליקציה
  if (!currentUser) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans"
      >
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 p-8 text-center space-y-4">
          <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center mx-auto">
            <Shield className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">אין הרשאת גישה פעילה</h2>
          <p className="text-sm text-slate-600">
            החשבון <strong>{authUser.email}</strong> אינו משויך למשתמש פעיל במערכת.
            פנה למנהל המערכת להסדרת ההרשאה.
          </p>
          <button
            onClick={handleLogout}
            className="w-full bg-slate-900 text-white font-semibold py-2.5 rounded-xl hover:bg-slate-800 transition cursor-pointer"
          >
            חזרה למסך הכניסה
          </button>
        </div>
      </div>
    );
  }

  if (currentUser.mustChangePassword) {
    return (
      <div
        dir="rtl"
        className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans"
      >
        <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 p-8">
          <div className="w-12 h-12 bg-amber-100 text-amber-600 rounded-2xl flex items-center justify-center mb-4">
            <KeyRound className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">
            הגדרת סיסמה אישית חדשה
          </h2>
          <p className="text-slate-600 text-sm mt-1">
            שלום{' '}
            <strong>
              {currentUser.firstName} {currentUser.lastName}
            </strong>
            , זוהי כניסתך הראשונה. אנא הגדר סיסמה אישית חדשה (לפחות 6 תווים)
            להמשך.
          </p>

          <form onSubmit={handleChangeFirstPassword} className="space-y-4 mt-6">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                סיסמה חדשה
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="הזן סיסמה חדשה (לפחות 6 תווים)"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                אימות סיסמה חדשה
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="הזן שוב את הסיסמה החדשה"
                className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none text-sm"
              />
            </div>

            {pwChangeError && (
              <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-xl text-xs">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{pwChangeError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isUpdatingPw}
              className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold py-2.5 rounded-xl transition cursor-pointer"
            >
              {isUpdatingPw ? 'שומר סיסמה...' : 'שמור סיסמה והיכנס למערכת'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-slate-50 text-slate-800 font-sans"
    >
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30 shadow-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-indigo-500 to-cyan-500 text-white p-2 rounded-xl shadow-sm">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-white text-base sm:text-lg leading-tight">
                מערכת ניהול ובקרת תהליכי חניכה
              </h1>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">
                  {currentUser.role === 'admin'
                    ? 'ממשק ניהול ובקרה'
                    : 'ממשק חונך מקצועי'}
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full">
                  <Cloud className="w-3 h-3" />{' '}
                  {cloudSynced ? 'מאומת ומסונכרן' : 'שומר...'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 bg-slate-800 px-3 py-1.5 rounded-full border border-slate-700">
              {currentUser.role === 'admin' ? (
                <Shield className="w-4 h-4 text-cyan-400" />
              ) : (
                <UserCheck className="w-4 h-4 text-emerald-400" />
              )}
              <span className="text-sm font-medium text-slate-100">
                {currentUser.firstName} {currentUser.lastName}
              </span>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm text-slate-300 hover:text-rose-400 transition px-2.5 py-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>יציאה</span>
            </button>
          </div>
        </div>

        <div className="bg-white border-t border-slate-200 text-slate-700">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-6 overflow-x-auto">
            {currentUser.role === 'admin' ? (
              <>
                <TabButton
                  active={adminTab === 'dashboard'}
                  onClick={() => setAdminTab('dashboard')}
                  icon={<BarChart3 className="w-4 h-4" />}
                  label="דאשבורד ניהול ובקרה"
                />
                <TabButton
                  active={adminTab === 'checklist'}
                  onClick={() => setAdminTab('checklist')}
                  icon={<ListChecks className="w-4 h-4" />}
                  label="עריכת תוכן וצ'קליסט חניכה"
                />
                <TabButton
                  active={adminTab === 'users'}
                  onClick={() => setAdminTab('users')}
                  icon={<Users className="w-4 h-4" />}
                  label="ניהול משתמשים ונחנכים"
                />
                <TabButton
                  active={adminTab === 'reports'}
                  onClick={() => setAdminTab('reports')}
                  icon={<FileSpreadsheet className="w-4 h-4" />}
                  label="הנפקת דוחות"
                />
              </>
            ) : (
              <>
                <TabButton
                  active={mentorTab === 'dashboard'}
                  onClick={() => setMentorTab('dashboard')}
                  icon={<BarChart3 className="w-4 h-4" />}
                  label="דאשבורד חונך ופערים פתוחים"
                />
                <TabButton
                  active={mentorTab === 'checklist'}
                  onClick={() => setMentorTab('checklist')}
                  icon={<CheckSquare className="w-4 h-4" />}
                  label="מילוי צ'קליסט חניכה"
                />
              </>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
        {currentUser.role === 'admin' && (
          <>
            {adminTab === 'dashboard' && (
              <AdminDashboard
                users={users}
                trainees={trainees}
                getTraineeStats={getTraineeStats}
                filterMentor={filterMentor}
                setFilterMentor={setFilterMentor}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
                adminViewMode={adminViewMode}
                setAdminViewMode={setAdminViewMode}
              />
            )}

            {adminTab === 'checklist' && (
              <AdminChecklistEditor
                template={template}
                newTopicTitle={newTopicTitle}
                setNewTopicTitle={setNewTopicTitle}
                newTopicGoal={newTopicGoal}
                setNewTopicGoal={setNewTopicGoal}
                addTopic={addTopic}
                updateTopicField={updateTopicField}
                deleteTopic={deleteTopic}
                addSubtopic={addSubtopic}
                updateSubtopicTitle={updateSubtopicTitle}
                deleteSubtopic={deleteSubtopic}
                addChecklistItem={addChecklistItem}
                updateChecklistItem={updateChecklistItem}
                deleteChecklistItem={deleteChecklistItem}
              />
            )}

            {adminTab === 'users' && (
              <AdminUsersManager
                users={users}
                trainees={trainees}
                currentUser={currentUser}
                newUserForm={newUserForm}
                setNewUserForm={setNewUserForm}
                handleAddUser={handleAddUser}
                isCreatingUser={isCreatingUser}
                userActionStatus={userActionStatus}
                handleSendPasswordReset={handleSendPasswordReset}
                handleDeleteUser={handleDeleteUser}
                newTraineeForm={newTraineeForm}
                setNewTraineeForm={setNewTraineeForm}
                handleAddTrainee={handleAddTrainee}
                handleReassignTrainee={handleReassignTrainee}
                handleDeleteTrainee={handleDeleteTrainee}
              />
            )}

            {adminTab === 'reports' && (
              <AdminReportsGenerator
                users={users}
                trainees={trainees}
                template={template}
                progress={progress}
                allChecklistItems={allChecklistItems}
                getTraineeStats={getTraineeStats}
              />
            )}
          </>
        )}

        {currentUser.role === 'mentor' && (
          <>
            {mentorTab === 'dashboard' && (
              <MentorDashboard
                currentUser={currentUser}
                trainees={trainees.filter((t) => t.mentorId === currentUser.id)}
                selectedTraineeId={selectedTraineeId}
                setSelectedTraineeId={setSelectedTraineeId}
                getTraineeStats={getTraineeStats}
                onGoToChecklist={() => setMentorTab('checklist')}
              />
            )}

            {mentorTab === 'checklist' && (
              <MentorChecklistView
                trainees={trainees.filter((t) => t.mentorId === currentUser.id)}
                selectedTraineeId={selectedTraineeId}
                setSelectedTraineeId={setSelectedTraineeId}
                template={template}
                progress={progress}
                updateTraineeProgress={updateTraineeProgress}
                getTraineeStats={getTraineeStats}
                isItemCompleted={isItemCompleted}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

function TabButton({ active, onClick, icon, label }: any) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 py-3.5 px-1 border-b-2 text-sm font-medium whitespace-nowrap transition cursor-pointer ${
        active
          ? 'border-indigo-600 text-indigo-600'
          : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function AdminReportsGenerator({
  users,
  trainees,
  progress,
  allChecklistItems,
  getTraineeStats,
}: any) {
  const mentors = users.filter((u: any) => u.role === 'mentor');
  const [selectedMentor, setSelectedMentor] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');

  const [selectedColumns, setSelectedColumns] = useState<Record<string, boolean>>({
    traineeName: true,
    roleTitle: true,
    mentorName: true,
    startDate: true,
    daysElapsed: true,
    targetDays: true,
    percent: true,
    completedRatio: true,
    paceStatus: true,
    lastActivity: true,
    missingItemsList: true,
    notesAndAnswers: false,
  });

  const columnDefinitions = [
    { key: 'traineeName', label: 'שם הנחנך' },
    { key: 'roleTitle', label: 'תפקיד / מחלקה' },
    { key: 'mentorName', label: 'חונך אחראי' },
    { key: 'startDate', label: 'תאריך קליטה' },
    { key: 'daysElapsed', label: 'ימי חניכה בפועל' },
    { key: 'targetDays', label: 'יעד ימי חניכה' },
    { key: 'percent', label: 'אחוז ביצוע (%)' },
    { key: 'completedRatio', label: 'סעיפים שהושלמו / סה״כ' },
    { key: 'paceStatus', label: 'סטטוס קצב והסמכה' },
    { key: 'lastActivity', label: 'תאריך עדכון אחרון' },
    { key: 'missingItemsList', label: 'פירוט סעיפים פתוחים' },
    { key: 'notesAndAnswers', label: 'הערות חונך ותשובות לשאלות' },
  ];

  const toggleColumn = (key: string) => {
    setSelectedColumns((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleAllColumns = (value: boolean) => {
    const next: Record<string, boolean> = {};
    columnDefinitions.forEach((col) => {
      next[col.key] = value;
    });
    setSelectedColumns(next);
  };

  const reportRows = useMemo(() => {
    return trainees
      .map((t: any) => {
        const mentor = users.find((u: any) => u.id === t.mentorId);
        const mentorName = mentor
          ? `${mentor.firstName} ${mentor.lastName}`
          : 'לא שויך';
        const stats = getTraineeStats(t);

        const paceLabel =
          stats.paceStatus === 'completed'
            ? 'הוסמך (100%)'
            : stats.paceStatus === 'delayed'
            ? 'חריגת קצב / פיגור בלו״ז'
            : 'בקצב תקין';

        const missingItemsText =
          stats.missingItems.length === 0
            ? 'אין סעיפים פתוחים'
            : stats.missingItems
                .map((item: any) => `${item.itemNumber} ${item.text}`)
                .join(' | ');

        const traineeProg = progress[t.id] || {};
        const notesList: string[] = [];
        allChecklistItems.forEach((item: any) => {
          const entry = traineeProg[item.id];
          if (entry?.note && entry.note.trim()) {
            notesList.push(`[${item.itemNumber}] הערה: ${entry.note.trim()}`);
          }
          if (entry?.answer && entry.answer.trim()) {
            notesList.push(`[${item.itemNumber}] תשובה: ${entry.answer.trim()}`);
          }
        });

        return {
          id: t.id,
          mentorId: t.mentorId,
          rawPaceStatus: stats.paceStatus,
          traineeName: `${t.firstName} ${t.lastName}`,
          roleTitle: t.roleTitle || '',
          mentorName,
          startDate: t.startDate,
          daysElapsed: stats.daysElapsed,
          targetDays: t.targetDays || 30,
          percent: `${stats.percent}%`,
          completedRatio: `${stats.completedCount} מתוך ${stats.total}`,
          paceStatus: paceLabel,
          lastActivity: stats.lastActivity,
          missingItemsList: missingItemsText,
          notesAndAnswers:
            notesList.length > 0 ? notesList.join(' | ') : 'אין הערות רשומות',
        };
      })
      .filter((row: any) => {
        const matchMentor =
          selectedMentor === 'all' || row.mentorId === selectedMentor;
        const matchStatus =
          selectedStatus === 'all' || row.rawPaceStatus === selectedStatus;
        return matchMentor && matchStatus;
      });
  }, [
    trainees,
    users,
    progress,
    allChecklistItems,
    getTraineeStats,
    selectedMentor,
    selectedStatus,
  ]);

  const activeColumns = columnDefinitions.filter(
    (col) => selectedColumns[col.key]
  );

  const handleExportExcel = () => {
    if (activeColumns.length === 0) return;

    const escapeHtml = (val: any) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const headerCells = activeColumns
      .map(
        (col) =>
          `<th style="background-color:#1e293b;color:#ffffff;font-weight:bold;padding:10px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(
            col.label
          )}</th>`
      )
      .join('');

    const bodyRows = reportRows
      .map((row: any) => {
        const cells = activeColumns
          .map(
            (col) =>
              `<td style="padding:8px;border:1px solid #cbd5e1;text-align:right;vertical-align:top;">${escapeHtml(
                row[col.key]
              )}</td>`
          )
          .join('');
        return `<tr>${cells}</tr>`;
      })
      .join('');

    const todayStr = new Date().toISOString().split('T')[0];
    const htmlTable = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office"
            xmlns:x="urn:schemas-microsoft-com:office:excel"
            xmlns="http://www.w3.org/TR/REC-html40" dir="rtl">
      <head>
        <meta charset="UTF-8" />
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>דוח חניכה</x:Name>
                <x:WorksheetOptions>
                  <x:DisplayRightToLeft/>
                </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
      </head>
      <body dir="rtl">
        <table dir="rtl" border="1" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:12pt;">
          <thead><tr>${headerCells}</tr></thead>
          <tbody>${bodyRows}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff' + htmlTable], {
      type: 'application/vnd.ms-excel;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `דוח_בקרת_חניכה_${todayStr}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-emerald-600" />
              <span>הנפקת דוחות Excel מותאמים אישית</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              בחר את הפרמטרים והעמודות שברצונך להציג בדוח, סנן לפי חונך או סטטוס
              והורד קובץ Excel מסודר מימין לשמאל.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportExcel}
            disabled={activeColumns.length === 0 || reportRows.length === 0}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white font-bold text-sm px-5 py-2.5 rounded-xl transition shadow-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>הורד דוח Excel ({reportRows.length} רשומות)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              סינון לפי חונך אחראי
            </label>
            <select
              value={selectedMentor}
              onChange={(e) => setSelectedMentor(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">כל החונכים במערכת</option>
              {mentors.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.firstName} {m.lastName}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              סינון לפי סטטוס תהליך חניכה
            </label>
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">כל הסטטוסים</option>
              <option value="on_track">בקצב תקין</option>
              <option value="delayed">חריגת קצב / פיגור בלו״ז</option>
              <option value="completed">הוסמך (100%)</option>
            </select>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-slate-800">
              בחר פרמטרים (עמודות) להצגה בדוח:
            </h3>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => toggleAllColumns(true)}
                className="text-indigo-600 hover:underline font-medium cursor-pointer"
              >
                סמן הכל
              </button>
              <span className="text-slate-300">|</span>
              <button
                type="button"
                onClick={() => toggleAllColumns(false)}
                className="text-slate-500 hover:underline font-medium cursor-pointer"
              >
                נקה בחירה
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5">
            {columnDefinitions.map((col) => (
              <label
                key={col.key}
                className={`flex items-center gap-2.5 p-3 rounded-xl border text-sm cursor-pointer select-none transition ${
                  selectedColumns[col.key]
                    ? 'bg-indigo-50/70 border-indigo-300 text-indigo-950 font-semibold'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={Boolean(selectedColumns[col.key])}
                  onChange={() => toggleColumn(col.key)}
                  className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span>{col.label}</span>
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-800">
              תצוגה מקדימה של הדוח לפני ייצוא
            </h3>
            <p className="text-xs text-slate-500">
              מציג {activeColumns.length} עמודות נבחרות עבור {reportRows.length}{' '}
              נחנכים
            </p>
          </div>
        </div>

        {activeColumns.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            אנא סמן לפחות פרמטר אחד להצגה בדוח.
          </div>
        ) : reportRows.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            לא נמצאו רשומות התואמות לסינון שנבחר.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-xs">
                  {activeColumns.map((col) => (
                    <th
                      key={col.key}
                      className="py-3 px-4 font-semibold whitespace-nowrap border-l border-slate-700"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {reportRows.map((row: any) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    {activeColumns.map((col) => (
                      <td
                        key={col.key}
                        className="py-3 px-4 text-slate-700 align-top max-w-xs"
                      >
                        {row[col.key]}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminDashboard({
  users,
  trainees,
  getTraineeStats,
  filterMentor,
  setFilterMentor,
  searchQuery,
  setSearchQuery,
  adminViewMode,
  setAdminViewMode,
}: any) {
  const mentors = users.filter((u: any) => u.role === 'mentor');

  const enrichedTrainees = useMemo(() => {
    return trainees.map((t: any) => {
      const mentor = users.find((u: any) => u.id === t.mentorId);
      const stats = getTraineeStats(t);
      return {
        ...t,
        mentorName: mentor
          ? `${mentor.firstName} ${mentor.lastName}`
          : 'לא שויך',
        stats,
      };
    });
  }, [trainees, users, getTraineeStats]);

  const filteredTrainees = enrichedTrainees.filter((t: any) => {
    const matchesMentor = filterMentor === 'all' || t.mentorId === filterMentor;
    const fullName =
      `${t.firstName} ${t.lastName} ${t.mentorName} ${t.roleTitle}`.toLowerCase();
    const matchesSearch = fullName.includes(searchQuery.toLowerCase());
    return matchesMentor && matchesSearch;
  });

  const avgCompletion =
    enrichedTrainees.length === 0
      ? 0
      : Math.round(
          enrichedTrainees.reduce(
            (acc: number, t: any) => acc + t.stats.percent,
            0
          ) / enrichedTrainees.length
        );

  const avgDays =
    enrichedTrainees.length === 0
      ? 0
      : Math.round(
          enrichedTrainees.reduce(
            (acc: number, t: any) => acc + t.stats.daysElapsed,
            0
          ) / enrichedTrainees.length
        );

  const delayedCount = enrichedTrainees.filter(
    (t: any) => t.stats.paceStatus === 'delayed'
  ).length;
  const completedCount = enrichedTrainees.filter(
    (t: any) => t.stats.percent === 100
  ).length;

  const mentorWorkload = mentors.map((m: any) => {
    const assigned = enrichedTrainees.filter((t: any) => t.mentorId === m.id);
    const avgPct =
      assigned.length === 0
        ? 0
        : Math.round(
            assigned.reduce((s: number, t: any) => s + t.stats.percent, 0) /
              assigned.length
          );
    return {
      ...m,
      count: assigned.length,
      avgPct,
    };
  });

  const maxLoad = Math.max(1, ...mentorWorkload.map((m: any) => m.count));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="אחוז ביצוע חניכה ממוצע"
          value={`${avgCompletion}%`}
          subtitle={`מתוך ${enrichedTrainees.length} תהליכי חניכה פעילים`}
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          accent="bg-emerald-50"
        />
        <KpiCard
          title="זמן חניכה ממוצע"
          value={`${avgDays} ימים`}
          subtitle="מרגע קליטת העובד לתהליך"
          icon={<Clock className="w-5 h-5 text-indigo-600" />}
          accent="bg-indigo-50"
        />
        <KpiCard
          title="נחנכים שהוסמכו (100%)"
          value={`${completedCount} / ${enrichedTrainees.length}`}
          subtitle="סיימו את כל סעיפי הצ'קליסט"
          icon={<Award className="w-5 h-5 text-purple-600" />}
          accent="bg-purple-50"
        />
        <KpiCard
          title="חניכים בחריגת קצב"
          value={delayedCount}
          subtitle={
            delayedCount > 0
              ? 'דורש תשומת לב מול החונך'
              : 'כל התהליכים בקצב תקין'
          }
          icon={
            <AlertCircle
              className={`w-5 h-5 ${
                delayedCount > 0 ? 'text-amber-600' : 'text-slate-500'
              }`}
            />
          }
          accent={delayedCount > 0 ? 'bg-amber-50' : 'bg-slate-100'}
        />
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-3 items-center justify-between">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-3" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="חיפוש לפי שם נחנך, חונך או תפקיד..."
              className="w-full pr-9 pl-3 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <select
            value={filterMentor}
            onChange={(e) => setFilterMentor(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-xl text-sm bg-white outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">כל החונכים ({mentors.length})</option>
            {mentors.map((m: any) => (
              <option key={m.id} value={m.id}>
                {m.firstName} {m.lastName}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl self-end md:self-auto">
          <button
            onClick={() => setAdminViewMode('both')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              adminViewMode === 'both'
                ? 'bg-white shadow-sm text-indigo-600'
                : 'text-slate-600'
            }`}
          >
            תצוגה משולבת
          </button>
          <button
            onClick={() => setAdminViewMode('charts')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              adminViewMode === 'charts'
                ? 'bg-white shadow-sm text-indigo-600'
                : 'text-slate-600'
            }`}
          >
            גרפים בלבד
          </button>
          <button
            onClick={() => setAdminViewMode('list')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
              adminViewMode === 'list'
                ? 'bg-white shadow-sm text-indigo-600'
                : 'text-slate-600'
            }`}
          >
            רשימה בלבד
          </button>
        </div>
      </div>

      {(adminViewMode === 'both' || adminViewMode === 'charts') && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-1">
              עומס חניכים לכל חונך
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              מספר נחנכים משויכים ואחוז התקדמות ממוצע לכל חונך
            </p>
            <div className="space-y-4">
              {mentorWorkload.map((m: any) => (
                <div key={m.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-slate-700">
                      {m.firstName} {m.lastName}
                    </span>
                    <span className="text-slate-600 font-semibold">
                      {m.count} חניכים{' '}
                      <span className="text-xs font-normal text-slate-400">
                        (ממוצע ביצוע: {m.avgPct}%)
                      </span>
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-3 rounded-full transition-all duration-500"
                      style={{ width: `${(m.count / maxLoad) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
              {mentorWorkload.length === 0 && (
                <p className="text-sm text-slate-400">
                  אין חונכים רשומים במערכת.
                </p>
              )}
            </div>
          </div>

          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
            <h3 className="font-bold text-slate-800 mb-1">
              אחוז ביצוע תהליך החניכה לפי נחנך
            </h3>
            <p className="text-xs text-slate-500 mb-5">
              משוקלל לפי סימון תיבות Checkbox ומענה על שאלות פתוחות
            </p>
            <div className="space-y-4">
              {filteredTrainees.map((t: any) => (
                <div key={t.id}>
                  <div className="flex justify-between text-sm mb-1">
                    <div>
                      <span className="font-medium text-slate-800">
                        {t.firstName} {t.lastName}
                      </span>
                      <span className="text-xs text-slate-400 mr-2">
                        ({t.mentorName})
                      </span>
                    </div>
                    <span className="font-bold text-slate-700">
                      {t.stats.percent}%
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden">
                    <div
                      className={`h-3 rounded-full transition-all duration-500 ${
                        t.stats.percent === 100
                          ? 'bg-emerald-500'
                          : t.stats.paceStatus === 'delayed'
                          ? 'bg-amber-500'
                          : 'bg-blue-600'
                      }`}
                      style={{ width: `${t.stats.percent}%` }}
                    />
                  </div>
                </div>
              ))}
              {filteredTrainees.length === 0 && (
                <p className="text-sm text-slate-400">לא נמצאו נתונים להצגה.</p>
              )}
            </div>
          </div>
        </div>
      )}

      {(adminViewMode === 'both' || adminViewMode === 'list') && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="p-5 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-800">
                סטטוס תהליכי חניכה מפורט
              </h3>
              <p className="text-xs text-slate-500">
                מעקב פרטני אחר כל נחנך, חונך מלווה, משך זמן ועדכון אחרון
              </p>
            </div>
            <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-medium">
              {filteredTrainees.length} רשומות
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-3 px-4 font-semibold">שם הנחנך</th>
                  <th className="py-3 px-4 font-semibold">תפקיד</th>
                  <th className="py-3 px-4 font-semibold">חונך אחראי</th>
                  <th className="py-3 px-4 font-semibold">משך חניכה</th>
                  <th className="py-3 px-4 font-semibold">אחוז ביצוע</th>
                  <th className="py-3 px-4 font-semibold">סטטוס קצב</th>
                  <th className="py-3 px-4 font-semibold">עדכון אחרון</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredTrainees.map((t: any) => (
                  <tr key={t.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {t.firstName} {t.lastName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {t.roleTitle}
                    </td>
                    <td className="py-3.5 px-4 text-slate-700">
                      {t.mentorName}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">
                      {t.stats.daysElapsed} ימים{' '}
                      <span className="text-xs text-slate-400">
                        / {t.targetDays}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="w-20 bg-slate-200 rounded-full h-2">
                          <div
                            className={`h-2 rounded-full ${
                              t.stats.percent === 100
                                ? 'bg-emerald-500'
                                : 'bg-indigo-600'
                            }`}
                            style={{ width: `${t.stats.percent}%` }}
                          />
                        </div>
                        <span className="font-bold text-xs">
                          {t.stats.percent}%
                        </span>
                        <span className="text-xs text-slate-400">
                          ({t.stats.completedCount}/{t.stats.total})
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {t.stats.paceStatus === 'completed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          הושלם
                        </span>
                      )}
                      {t.stats.paceStatus === 'on_track' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
                          בקצב תקין
                        </span>
                      )}
                      {t.stats.paceStatus === 'delayed' && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          פיגור בלו״ז
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-xs">
                      {t.stats.lastActivity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({ title, value, subtitle, icon, accent }: any) {
  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex items-start justify-between">
      <div>
        <p className="text-xs font-medium text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-slate-900 mt-1">{value}</p>
        <p className="text-xs text-slate-400 mt-1">{subtitle}</p>
      </div>
      <div className={`p-3 rounded-xl ${accent}`}>{icon}</div>
    </div>
  );
}

function AdminChecklistEditor({
  template,
  newTopicTitle,
  setNewTopicTitle,
  newTopicGoal,
  setNewTopicGoal,
  addTopic,
  updateTopicField,
  deleteTopic,
  addSubtopic,
  updateSubtopicTitle,
  deleteSubtopic,
  addChecklistItem,
  updateChecklistItem,
  deleteChecklistItem,
}: any) {
  const [subInputs, setSubInputs] = useState<Record<string, string>>({});
  const [itemInputs, setItemInputs] = useState<Record<string, string>>({});
  const [itemTypes, setItemTypes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-6">
      <div className="bg-indigo-50 border border-indigo-200 rounded-2xl p-4 flex items-start gap-3">
        <Shield className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
        <div className="text-sm text-indigo-900">
          <strong>עריכת תוכן מרכזי (הרשאת מנהל בלבד):</strong> כל שינוי שתבצע
          כאן יתעדכן מיד לכל החונכים. שים לב: התווית <em>"תת נושא"</em> מוצגת
          כאן לצורך ניהול בלבד — לחונך יוצג שם תת-הנושא עם ספרור אוטומטי (למשל
          1.1, 1.2) תחת הנושא המרכזי.
        </div>
      </div>

      <form
        onSubmit={addTopic}
        className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4"
      >
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-600" />
          <span>הוספת נושא מרכזי חדש</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              נושא (יעודכן ע"י המנהל בלבד)
            </label>
            <input
              type="text"
              required
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
              placeholder="לדוגמה: למידה עיונית והיכרות מקצועית"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              מטרת השלב (יעודכן ע"י המנהל בלבד)
            </label>
            <input
              type="text"
              value={newTopicGoal}
              onChange={(e) => setNewTopicGoal(e.target.value)}
              placeholder="לדוגמה: העובד יכיר את סביבת העבודה, כלי עבודה ומערכות"
              className="w-full px-3.5 py-2 border border-slate-300 rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>
        <button
          type="submit"
          className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>הוסף נושא מרכזי</span>
        </button>
      </form>

      <div className="space-y-6">
        {template.map((topic: any, tIdx: number) => (
          <div
            key={topic.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
          >
            <div className="bg-slate-900 text-white p-5 space-y-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2 flex-1">
                  <span className="bg-indigo-500 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                    נושא {tIdx + 1}
                  </span>
                  <input
                    type="text"
                    value={topic.title}
                    onChange={(e) =>
                      updateTopicField(topic.id, 'title', e.target.value)
                    }
                    className="bg-slate-800 text-white font-bold px-3 py-1.5 rounded-lg border border-slate-700 focus:border-indigo-400 outline-none flex-1 text-base"
                  />
                </div>
                <button
                  onClick={() => deleteTopic(topic.id)}
                  title="מחק נושא מרכזי"
                  className="text-slate-400 hover:text-red-400 p-1.5 rounded-lg hover:bg-slate-800 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-300 font-medium whitespace-nowrap">
                  מטרת השלב:
                </span>
                <input
                  type="text"
                  value={topic.goal}
                  onChange={(e) =>
                    updateTopicField(topic.id, 'goal', e.target.value)
                  }
                  className="bg-slate-800/80 text-slate-200 text-sm px-3 py-1 rounded-lg border border-slate-700 focus:border-indigo-400 outline-none flex-1"
                />
              </div>
            </div>

            <div className="p-5 space-y-5">
              {topic.subtopics.map((sub: any, sIdx: number) => (
                <div
                  key={sub.id}
                  className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 flex-1">
                      <span className="text-xs font-bold bg-amber-100 text-amber-800 px-2.5 py-1 rounded-md">
                        תת נושא ({tIdx + 1}.{sIdx + 1})
                      </span>
                      <input
                        type="text"
                        value={sub.title}
                        onChange={(e) =>
                          updateSubtopicTitle(topic.id, sub.id, e.target.value)
                        }
                        className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-sm font-bold text-slate-800 flex-1 outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <button
                      onClick={() => deleteSubtopic(topic.id, sub.id)}
                      className="text-slate-400 hover:text-red-600 p-1.5 rounded-lg hover:bg-white transition cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="space-y-2 pr-4 border-r-2 border-indigo-200">
                    {sub.items.map((item: any, iIdx: number) => (
                      <div
                        key={item.id}
                        className="bg-white p-3 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center gap-2"
                      >
                        <span className="text-xs font-mono font-bold text-slate-400">
                          {tIdx + 1}.{sIdx + 1}.{iIdx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.text}
                          onChange={(e) =>
                            updateChecklistItem(
                              topic.id,
                              sub.id,
                              item.id,
                              'text',
                              e.target.value
                            )
                          }
                          className="flex-1 text-sm text-slate-800 px-2.5 py-1 border border-transparent hover:border-slate-200 focus:border-indigo-400 rounded-lg outline-none"
                        />
                        <select
                          value={item.type}
                          onChange={(e) =>
                            updateChecklistItem(
                              topic.id,
                              sub.id,
                              item.id,
                              'type',
                              e.target.value
                            )
                          }
                          className="text-xs bg-slate-100 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 outline-none"
                        >
                          <option value="checkbox">
                            תיבת סימון (Checkbox)
                          </option>
                          <option value="qa">שאלה ותשובה (טקסט חופשי)</option>
                          <option value="checkbox_note">
                            Checkbox + הערה כתובה
                          </option>
                        </select>
                        <button
                          onClick={() =>
                            deleteChecklistItem(topic.id, sub.id, item.id)
                          }
                          className="text-slate-400 hover:text-red-600 p-1 rounded-lg self-end sm:self-auto cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}

                    <div className="flex flex-col sm:flex-row gap-2 pt-2">
                      <input
                        type="text"
                        value={itemInputs[sub.id] || ''}
                        onChange={(e) =>
                          setItemInputs({
                            ...itemInputs,
                            [sub.id]: e.target.value,
                          })
                        }
                        placeholder="הוסף סעיף בדיקה או שאלה חדשה..."
                        className="flex-1 bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                      <select
                        value={itemTypes[sub.id] || 'checkbox'}
                        onChange={(e) =>
                          setItemTypes({
                            ...itemTypes,
                            [sub.id]: e.target.value,
                          })
                        }
                        className="bg-white border border-slate-300 rounded-xl px-3 py-1.5 text-xs text-slate-700 outline-none"
                      >
                        <option value="checkbox">תיבת סימון (Checkbox)</option>
                        <option value="qa">שאלה ותשובה (טקסט חופשי)</option>
                        <option value="checkbox_note">
                          Checkbox + הערה כתובה
                        </option>
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          addChecklistItem(
                            topic.id,
                            sub.id,
                            itemInputs[sub.id] || '',
                            itemTypes[sub.id] || 'checkbox'
                          );
                          setItemInputs({ ...itemInputs, [sub.id]: '' });
                        }}
                        className="bg-slate-800 hover:bg-slate-900 text-white text-xs font-medium px-3.5 py-2 rounded-xl transition whitespace-nowrap cursor-pointer"
                      >
                        + הוסף סעיף
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              <div className="flex gap-2 pt-1">
                <input
                  type="text"
                  value={subInputs[topic.id] || ''}
                  onChange={(e) =>
                    setSubInputs({ ...subInputs, [topic.id]: e.target.value })
                  }
                  placeholder="הזן שם לתת נושא חדש..."
                  className="flex-1 bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => {
                    addSubtopic(topic.id, subInputs[topic.id] || '');
                    setSubInputs({ ...subInputs, [topic.id]: '' });
                  }}
                  className="bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-sm font-medium px-4 py-2 rounded-xl transition whitespace-nowrap cursor-pointer"
                >
                  + הוסף תת נושא
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function AdminUsersManager({
  users,
  trainees,
  currentUser,
  newUserForm,
  setNewUserForm,
  handleAddUser,
  isCreatingUser,
  userActionStatus,
  handleSendPasswordReset,
  handleDeleteUser,
  newTraineeForm,
  setNewTraineeForm,
  handleAddTrainee,
  handleReassignTrainee,
  handleDeleteTrainee,
}: any) {
  const mentors = users.filter((u: any) => u.role === 'mentor');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div>
          <h3 className="font-bold text-slate-900 text-lg">
            ניהול הרשאות משתמשים (מנהלים וחונכים)
          </h3>
          <p className="text-xs text-slate-500">
            משתמש חדש נוצר מיד במערכת האבטחה עם סיסמה ראשונית <strong>123456</strong> ונדרש להחליפה בכניסה הראשונה.
          </p>
        </div>

        <form
          onSubmit={handleAddUser}
          className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="שם פרטי"
              value={newUserForm.firstName}
              onChange={(e) =>
                setNewUserForm({ ...newUserForm, firstName: e.target.value })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              required
              placeholder="שם משפחה"
              value={newUserForm.lastName}
              onChange={(e) =>
                setNewUserForm({ ...newUserForm, lastName: e.target.value })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="email"
              required
              dir="ltr"
              placeholder="כתובת אימייל (name@company.com)"
              value={newUserForm.email}
              onChange={(e) =>
                setNewUserForm({ ...newUserForm, email: e.target.value })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm text-left outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <select
              value={newUserForm.role}
              onChange={(e) =>
                setNewUserForm({ ...newUserForm, role: e.target.value })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="mentor">חונך</option>
              <option value="admin">מנהל מערכת</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={isCreatingUser}
            className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-medium py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>
              {isCreatingUser
                ? 'יוצר חשבון מאובטח...'
                : 'הוסף משתמש (סיסמה ראשונית: 123456)'}
            </span>
          </button>

          {userActionStatus && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                userActionStatus.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{userActionStatus.message}</span>
            </div>
          )}
        </form>

        <div className="divide-y divide-slate-100">
          {users.map((u: any) => (
            <div
              key={u.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-800">
                    {u.firstName} {u.lastName}
                  </span>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      u.role === 'admin'
                        ? 'bg-indigo-100 text-indigo-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {u.role === 'admin' ? 'מנהל' : 'חונך'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {u.email ? (
                    <span dir="ltr" className="font-mono text-slate-600">
                      {u.email}
                    </span>
                  ) : (
                    <span className="text-amber-600 font-medium">
                      משתמש ישן ללא מייל — מומלץ למחוק ולהוסיף מחדש עם מייל
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {u.email && (
                  <button
                    onClick={() => handleSendPasswordReset(u)}
                    title="שלח מייל לאיפוס סיסמה"
                    className="text-xs bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 px-2.5 py-1.5 rounded-lg flex items-center gap-1 transition cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>איפוס סיסמה במייל</span>
                  </button>
                )}
                {u.id !== currentUser.id && (
                  <button
                    onClick={() => handleDeleteUser(u.id)}
                    title="הסר משתמש"
                    className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-5">
        <div>
          <h3 className="font-bold text-slate-900 text-lg">
            ניהול עובדים נחנכים ושיוך לחונך
          </h3>
          <p className="text-xs text-slate-500">
            הוספת עובד חדש לתהליך חניכה והגדרת החונך המלווה שלו.
          </p>
        </div>

        <form
          onSubmit={handleAddTrainee}
          className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              required
              placeholder="שם פרטי של הנחנך"
              value={newTraineeForm.firstName}
              onChange={(e) =>
                setNewTraineeForm({
                  ...newTraineeForm,
                  firstName: e.target.value,
                })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              required
              placeholder="שם משפחה"
              value={newTraineeForm.lastName}
              onChange={(e) =>
                setNewTraineeForm({
                  ...newTraineeForm,
                  lastName: e.target.value,
                })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <input
              type="text"
              placeholder="תפקיד / מחלקה"
              value={newTraineeForm.roleTitle}
              onChange={(e) =>
                setNewTraineeForm({
                  ...newTraineeForm,
                  roleTitle: e.target.value,
                })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <select
              required
              value={newTraineeForm.mentorId}
              onChange={(e) =>
                setNewTraineeForm({
                  ...newTraineeForm,
                  mentorId: e.target.value,
                })
              }
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="">בחר חונך מלווה...</option>
              {mentors.map((m: any) => (
                <option key={m.id} value={m.id}>
                  {m.firstName} {m.lastName}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium py-2 rounded-lg transition flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>פתח תיק חניכה לעובד חדש</span>
          </button>
        </form>

        <div className="divide-y divide-slate-100">
          {trainees.map((t: any) => (
            <div
              key={t.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <p className="font-semibold text-sm text-slate-800">
                  {t.firstName} {t.lastName}
                </p>
                <p className="text-xs text-slate-400">
                  {t.roleTitle} • נקלט בתאריך {t.startDate}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={t.mentorId}
                  onChange={(e) => handleReassignTrainee(t.id, e.target.value)}
                  className="text-xs bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 outline-none"
                >
                  {mentors.map((m: any) => (
                    <option key={m.id} value={m.id}>
                      חונך: {m.firstName} {m.lastName}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => handleDeleteTrainee(t.id)}
                  className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function MentorDashboard({
  currentUser,
  trainees,
  selectedTraineeId,
  setSelectedTraineeId,
  getTraineeStats,
  onGoToChecklist,
}: any) {
  if (trainees.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <Users className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h3 className="text-lg font-bold text-slate-800">
          אין נחנכים המשויכים אליך כרגע
        </h3>
        <p className="text-sm text-slate-500 mt-1">
          פנה למנהל המערכת לשיוך עובדים חדשים לחניכה.
        </p>
      </div>
    );
  }

  const activeTrainee =
    trainees.find((t: any) => t.id === selectedTraineeId) || trainees[0];
  const stats = getTraineeStats(activeTrainee);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            שלום {currentUser.firstName}, בחר נחנך לצפייה בנתונים
          </h2>
          <p className="text-xs text-slate-500">
            סינון מהיר של התקדמות החניכה והסעיפים שטרם בוצעו
          </p>
        </div>

        <div className="flex items-center gap-3">
          <select
            value={activeTrainee.id}
            onChange={(e) => setSelectedTraineeId(e.target.value)}
            className="px-4 py-2.5 bg-indigo-50 border border-indigo-200 text-indigo-900 font-semibold rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {trainees.map((t: any) => (
              <option key={t.id} value={t.id}>
                {t.firstName} {t.lastName} — {t.roleTitle}
              </option>
            ))}
          </select>

          <button
            onClick={onGoToChecklist}
            className="bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium px-4 py-2.5 rounded-xl transition whitespace-nowrap cursor-pointer"
          >
            המשך מילוי צ'קליסט
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          title="אחוז השלמת חניכה"
          value={`${stats.percent}%`}
          subtitle={`${stats.completedCount} מתוך ${stats.total} סעיפים הושלמו`}
          icon={<CheckCircle2 className="w-5 h-5 text-emerald-600" />}
          accent="bg-emerald-50"
        />
        <KpiCard
          title="סעיפים שנותרו לביצוע"
          value={stats.missingItems.length}
          subtitle="ממתינים להשלמה ותיעוד"
          icon={<ListChecks className="w-5 h-5 text-amber-600" />}
          accent="bg-amber-50"
        />
        <KpiCard
          title="ימים מתחילת החניכה"
          value={`${stats.daysElapsed} ימים`}
          subtitle={`יעד הסמכה: ${activeTrainee.targetDays} ימים`}
          icon={<Clock className="w-5 h-5 text-indigo-600" />}
          accent="bg-indigo-50"
        />
        <KpiCard
          title="עדכון אחרון בתיק"
          value={stats.lastActivity}
          subtitle={
            stats.paceStatus === 'delayed'
              ? 'שים לב: קצב איטי מהיעד'
              : 'קצב התקדמות תקין'
          }
          icon={<FileText className="w-5 h-5 text-blue-600" />}
          accent="bg-blue-50"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              אלו סעיפים לא סיימתי לבצע עבור {activeTrainee.firstName}{' '}
              {activeTrainee.lastName}?
            </h3>
            <p className="text-xs text-slate-500">
              רשימת הפערים הפתוחים להשלמה (כולל שאלות פתוחות או הערות חובה שטרם
              מולאו)
            </p>
          </div>
          <span className="bg-amber-100 text-amber-800 text-xs font-bold px-3 py-1 rounded-full">
            {stats.missingItems.length} סעיפים פתוחים
          </span>
        </div>

        {stats.missingItems.length === 0 ? (
          <div className="p-8 text-center">
            <Award className="w-12 h-12 text-emerald-500 mx-auto mb-2" />
            <h4 className="font-bold text-slate-800">
              כל הכבוד! כל סעיפי החניכה הושלמו במלואם (100%)
            </h4>
            <p className="text-xs text-slate-500 mt-1">
              הנחנך עמד בכל דרישות הצ'קליסט.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {stats.missingItems.map((item: any) => (
              <div
                key={item.id}
                className="p-4 hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-indigo-600">
                      {item.topicTitle}
                    </span>
                    <span>•</span>
                    <span>
                      {item.subtopicNumber} {item.subtopicTitle}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-slate-800">
                    <span className="font-mono text-xs text-slate-400 ml-2">
                      {item.itemNumber}
                    </span>
                    {item.text}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-xs bg-slate-100 text-slate-600 px-2.5 py-1 rounded-lg">
                    {item.type === 'checkbox' && 'נדרש סימון V'}
                    {item.type === 'qa' && 'נדרשת תשובה כתובה'}
                    {item.type === 'checkbox_note' && 'נדרש V + התייחסות כתובה'}
                  </span>
                  <button
                    onClick={onGoToChecklist}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 px-2.5 py-1 rounded-lg hover:bg-indigo-50 transition cursor-pointer"
                  >
                    לביצוע ←
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function MentorChecklistView({
  trainees,
  selectedTraineeId,
  setSelectedTraineeId,
  template,
  progress,
  updateTraineeProgress,
  getTraineeStats,
  isItemCompleted,
}: any) {
  if (trainees.length === 0) {
    return (
      <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center text-slate-500">
        אין נחנכים משויכים.
      </div>
    );
  }

  const activeTrainee =
    trainees.find((t: any) => t.id === selectedTraineeId) || trainees[0];
  const stats = getTraineeStats(activeTrainee);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-28 z-20">
        <div className="flex items-center gap-3">
          <label className="text-sm font-semibold text-slate-700">
            נחנך פעיל:
          </label>
          <select
            value={activeTrainee.id}
            onChange={(e) => setSelectedTraineeId(e.target.value)}
            className="px-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm font-bold text-slate-900 outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {trainees.map((t: any) => (
              <option key={t.id} value={t.id}>
                {t.firstName} {t.lastName} ({t.roleTitle})
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-4 flex-1 max-w-md">
          <div className="flex-1">
            <div className="flex justify-between text-xs font-semibold mb-1">
              <span className="text-slate-600">התקדמות כוללת</span>
              <span className="text-indigo-600">
                {stats.percent}% ({stats.completedCount}/{stats.total})
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
              <div
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  stats.percent === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
                }`}
                style={{ width: `${stats.percent}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="space-y-6">
        {template.map((topic: any, tIdx: number) => (
          <div
            key={topic.id}
            className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
          >
            <div className="bg-slate-900 text-white p-5">
              <div className="flex items-center gap-2.5">
                <span className="bg-indigo-500 text-white text-xs font-bold px-2.5 py-1 rounded-lg">
                  נושא {tIdx + 1}
                </span>
                <h3 className="text-lg font-bold">{topic.title}</h3>
              </div>
              {topic.goal && (
                <p className="text-slate-300 text-sm mt-2 flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>
                    <strong>מטרת השלב:</strong> {topic.goal}
                  </span>
                </p>
              )}
            </div>

            <div className="p-5 space-y-6">
              {topic.subtopics.map((sub: any, sIdx: number) => (
                <div key={sub.id} className="space-y-3">
                  <h4 className="font-bold text-slate-800 text-base border-b border-slate-200 pb-2 flex items-center gap-2">
                    <span className="text-indigo-600 font-mono text-sm bg-indigo-50 px-2 py-0.5 rounded">
                      {tIdx + 1}.{sIdx + 1}
                    </span>
                    <span>{sub.title}</span>
                  </h4>

                  <div className="space-y-3">
                    {sub.items.map((item: any, iIdx: number) => {
                      const entry = progress[activeTrainee.id]?.[item.id] || {
                        checked: false,
                        note: '',
                        answer: '',
                      };
                      const completed = isItemCompleted(activeTrainee.id, item);

                      return (
                        <div
                          key={item.id}
                          className={`p-4 rounded-xl border transition ${
                            completed
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          {(item.type === 'checkbox' ||
                            item.type === 'checkbox_note') && (
                            <label className="flex items-start gap-3 cursor-pointer select-none">
                              <input
                                type="checkbox"
                                checked={Boolean(entry.checked)}
                                onChange={(e) =>
                                  updateTraineeProgress(
                                    activeTrainee.id,
                                    item.id,
                                    { checked: e.target.checked }
                                  )
                                }
                                className="w-5 h-5 mt-0.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                              />
                              <div className="flex-1">
                                <span
                                  className={`text-sm font-medium ${
                                    entry.checked
                                      ? 'text-slate-900'
                                      : 'text-slate-700'
                                  }`}
                                >
                                  <span className="font-mono text-xs text-slate-400 ml-2">
                                    {tIdx + 1}.{sIdx + 1}.{iIdx + 1}
                                  </span>
                                  {item.text}
                                </span>
                              </div>
                            </label>
                          )}

                          {item.type === 'checkbox_note' && (
                            <div className="mt-3 mr-8">
                              <input
                                type="text"
                                value={entry.note || ''}
                                onChange={(e) =>
                                  updateTraineeProgress(
                                    activeTrainee.id,
                                    item.id,
                                    { note: e.target.value }
                                  )
                                }
                                placeholder="הוסף הערה / התייחסות כתובה (חובה להשלמת הסעיף)..."
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          )}

                          {item.type === 'qa' && (
                            <div className="space-y-2">
                              <p className="text-sm font-medium text-slate-800">
                                <span className="font-mono text-xs text-slate-400 ml-2">
                                  {tIdx + 1}.{sIdx + 1}.{iIdx + 1}
                                </span>
                                {item.text}
                              </p>
                              <textarea
                                rows={2}
                                value={entry.answer || ''}
                                onChange={(e) =>
                                  updateTraineeProgress(
                                    activeTrainee.id,
                                    item.id,
                                    { answer: e.target.value }
                                  )
                                }
                                placeholder="הזן כאן את תשובת החונך / תיעוד הבדיקה..."
                                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
