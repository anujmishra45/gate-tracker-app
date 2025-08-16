"use client";
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  onSnapshot,
} from "firebase/firestore";

// --- Firebase Configuration ---
// This will be automatically populated by the environment.
const firebaseConfig =
  typeof __firebase_config !== "undefined"
    ? JSON.parse(__firebase_config)
    : {
        apiKey: "YOUR_API_KEY", // Fallback for local dev
        authDomain: "YOUR_AUTH_DOMAIN",
        projectId: "YOUR_PROJECT_ID",
        storageBucket: "YOUR_STORAGE_BUCKET",
        messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
        appId: "YOUR_APP_ID",
      };

// --- Initial App Data (for new users) ---
const courseDataRaw = `
C Programming
Introduction To C Programming - Part I • 1h 59m
Introduction to C Programming - Part II • 1h 44m
Data Types • 1h 49m
Operators - Part I • 1h 57m
Problem Solving Session - Part I • 1h 37m
Operators - Part II • 1h 41m
Operators - Part III • 1h 29m
Control flow statements - Part I • 1h 54m
Control flow statements - Part II • 1h 40m
Control flow statements - Part III • 1h 32m
Control flow statements - Part IV • 1h 36m
Control flow statements - Part V • 1h 12m
Functions and Storage Classes - Part I • 1h 40m
Functions and Storage Classes - Part II • 1h 35m
Recursion - Part I • 1h 18m
Recursion - Part II • 1h 19m
Recursion - Part III • 1h 47m
Problem Solving • 1h 12m
Arrays and Pointers - Part I • 33m
Arrays & Pointers Part - II • 1h 2m
Arrays & Pointers Part - III • 1h 14m
Arrays & Pointers Part - IV • 1h 12m
Arrays & Pointers Part - V • 1h 10m
Arrays & Pointers Part - VI • 1h 3m
Arrays & Pointers Part - VII • 1h 5m
Arrays & Pointers - Part VIII • 1h 3m
Arrays & Pointers - Part XI • 1h
Arrays & Pointers - Part X • 1h 3m
Strings - Part I • 1h 1m
Strings - Part II • 1h 3m
Strings - Part III • 40m
Structure and Union • 32m
Miscellaneous Topics • 39m
Miscellaneous Topics - Part II • 1h
Miscellaneous Topics - Part III • 53m
PYQs - Part I • 1h 1m
PYQs - Part II • 1h 26m
PYQs - Part III • 1h 28m
PYQs - Part IV • 45m
Data Structures
Introduction • 1h 1m
Arrays - Part I • 1h 15m
Arrays - Part II • 1h 11m
Arrays - Part III • 1h 5m
Arrays - Part IV • 41m
Problem Solving • 1h
Linked List - Part I • 1h 6m
Linked List - Part II • 1h 3m
Linked List - Part III • 1h
Linked List - Part IV • 59m
Linked List - Part V • 1h 3m
Linked List - Part VI • 1h 1m
Linked List - Part VII • 1h
Stack and Queue - Part I • 58m
Stack and Queue - Part II • 1h 2m
Stack and Queue - Part III • 1h 9m
Stack & Queue -Part IV • 1h 5m
Stack & Queue -Part V • 1h 6m
Stack & Queue - Part VI • 1h 30m
Stack & Queue - Part VII • 1h 29m
Trees - Part I • 1h 31m
Trees - Part II • 1h 13m
Trees - Part III • 1h 13m
Trees - Part IV • 1h
Trees - Part V • 1h 7m
Trees - Part VI • 54m
Trees - Part VII • 25m
Trees - Part VIII • 1h 10m
Trees - Part X • 56m
Graph Representation • 1h 2m
Hashing • 48m
Revision • 1h 2m
PYQs - Part I • 52m
Problem Solving - Part I • 1h 31m
Problem solving - Part II • 1h 30m
Problem solving - Part III • 1h 31m
Problem solving - Part IV • 1h 40m
Problem solving - Part V • 1h 1m
`;

const initialSubjectLinks = {
  "C Programming":
    "https://unacademy.com/course/comprehensive-course-on-c--programming/WY4D3M9Q",
  "Data Structures":
    "https://unacademy.com/course/course-on-data-structure/4IJKQO8D",
};

const subjectImages = {
  "C Programming": "https://placehold.co/600x400/0369A1/FFFFFF?text=C+Code",
  "Data Structures":
    "https://placehold.co/600x400/4338CA/FFFFFF?text=Data+Structures",
};

const defaultGlobalPyqLink =
  "https://practicepaper.in/gate-cse/topic-wise-practice-of-gate-cse-previous-year-papers";

// --- Helper Functions ---
const getTodayString = () => new Date().toISOString().split("T")[0];

const parseDurationToMinutes = (durationStr = "0m") => {
  let totalMinutes = 0;
  const hoursMatch = durationStr.match(/(\d+)h/);
  const minutesMatch = durationStr.match(/(\d+)m/);
  if (hoursMatch) totalMinutes += parseInt(hoursMatch[1], 10) * 60;
  if (minutesMatch) totalMinutes += parseInt(minutesMatch[1], 10);
  return totalMinutes;
};

const formatMinutesToHM = (minutes) => {
  if (isNaN(minutes) || minutes < 0) return "0h 0m";
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
};

const parseCourseData = (rawData) => {
  const lines = rawData.trim().split("\n");
  const subjects = [];
  let currentSubject = null;
  lines.forEach((line) => {
    line = line.trim();
    if (!line) return;
    if (line.includes("•")) {
      if (currentSubject) {
        const [name, duration] = line.split("•").map((s) => s.trim());
        currentSubject.lessons.push({
          id: crypto.randomUUID(),
          name,
          duration,
          durationInMinutes: parseDurationToMinutes(duration),
        });
      }
    } else {
      if (currentSubject) subjects.push(currentSubject);
      currentSubject = {
        name: line,
        lessons: [],
        link: initialSubjectLinks[line] || "",
        pyqLink: "",
      };
    }
  });
  if (currentSubject) subjects.push(currentSubject);
  return subjects;
};

const createInitialUserData = () => {
  const defaultTargetDate = new Date();
  defaultTargetDate.setMonth(defaultTargetDate.getMonth() + 6);
  return {
    subjects: parseCourseData(courseDataRaw),
    completedLessons: {},
    streaks: [],
    targetDate: defaultTargetDate.toISOString().split("T")[0],
    testSeries: [],
    theme: "light",
    ongoingSubjects: {},
    todaysPlan: { date: null, lessonIds: [] },
    globalPyqLink: defaultGlobalPyqLink,
  };
};

// --- Firebase Initialization ---
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const provider = new GoogleAuthProvider();

// --- Main App Component ---
export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <p className="text-lg">Loading...</p>
      </div>
    );
  }

  return user ? <GateTracker user={user} /> : <LoginScreen />;
}

const LoginScreen = () => {
  const handleLogin = async () => {
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Error signing in with Google:", error);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col items-center justify-center bg-gray-100 dark:bg-gray-900">
      <h1 className="text-4xl font-bold mb-4">GATE CSE Progress Tracker</h1>
      <p className="mb-8 text-gray-600 dark:text-gray-300">
        Sign in to save and sync your progress.
      </p>
      <button
        onClick={handleLogin}
        className="bg-blue-600 text-white font-bold py-3 px-6 rounded-lg flex items-center space-x-2 hover:bg-blue-700 transition"
      >
        <svg className="w-6 h-6" viewBox="0 0 48 48">
          <path
            fill="#EA4335"
            d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
          ></path>
          <path
            fill="#4285F4"
            d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
          ></path>
          <path
            fill="#FBBC05"
            d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 11.22l7.97-6.63z"
          ></path>
          <path
            fill="#34A853"
            d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
          ></path>
          <path fill="none" d="M0 0h48v48H0z"></path>
        </svg>
        <span>Sign in with Google</span>
      </button>
    </div>
  );
};

const GateTracker = ({ user }) => {
  const [appState, setAppState] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [editingSubjectName, setEditingSubjectName] = useState(null);
  const [isAddSubjectModalOpen, setIsAddSubjectModalOpen] = useState(false);

  const userDocRef = useMemo(() => doc(db, "users", user.uid), [user.uid]);

  useEffect(() => {
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
      if (docSnap.exists()) {
        setAppState(docSnap.data());
      } else {
        const initialData = createInitialUserData();
        setDoc(userDocRef, initialData).then(() => {
          setAppState(initialData);
        });
      }
      setLoadingData(false);
    });
    return () => unsubscribe();
  }, [userDocRef]);

  const updateFirestoreState = useCallback(
    async (newState) => {
      await setDoc(userDocRef, newState, { merge: true });
    },
    [userDocRef]
  );

  useEffect(() => {
    if (!appState) return;
    const today = getTodayString();
    if (appState.todaysPlan?.date !== today) {
      let lessonIdsForToday = [];
      for (const subjectName in appState.ongoingSubjects) {
        const target = appState.ongoingSubjects[subjectName];
        const subject = appState.subjects.find((s) => s.name === subjectName);
        if (subject) {
          const nextLessonIds = subject.lessons
            .filter((l) => !appState.completedLessons[l.id])
            .slice(0, target)
            .map((l) => l.id);
          lessonIdsForToday.push(...nextLessonIds);
        }
      }
      updateFirestoreState({
        ...appState,
        todaysPlan: { date: today, lessonIds: lessonIdsForToday },
      });
    }
  }, [
    appState?.ongoingSubjects,
    appState?.subjects,
    appState?.completedLessons,
    appState?.todaysPlan?.date,
  ]);

  const handleLessonToggle = useCallback(
    (lessonId) => {
      if (!appState) return;
      const newState = JSON.parse(JSON.stringify(appState));
      const { completedLessons, streaks } = newState;
      const today = getTodayString();

      if (completedLessons[lessonId]) {
        const completionDate = completedLessons[lessonId].date;
        delete completedLessons[lessonId];
        if (
          !Object.values(completedLessons).some(
            (l) => l.date === completionDate
          )
        ) {
          const index = streaks.indexOf(completionDate);
          if (index > -1) streaks.splice(index, 1);
        }
      } else {
        completedLessons[lessonId] = { date: today };
        if (!streaks.includes(today)) streaks.push(today);
      }
      updateFirestoreState(newState);
    },
    [appState, updateFirestoreState]
  );

  const handleUpdateSubject = (
    subjectName,
    updatedLessons,
    updatedLink,
    pyqLink
  ) => {
    const newState = JSON.parse(JSON.stringify(appState));
    newState.subjects = newState.subjects.map((s) =>
      s.name === subjectName
        ? { ...s, lessons: updatedLessons, link: updatedLink, pyqLink: pyqLink }
        : s
    );
    updateFirestoreState(newState);
  };

  const handleAddNewSubject = (newSubject) => {
    const newState = JSON.parse(JSON.stringify(appState));
    newState.subjects.push(newSubject);
    updateFirestoreState(newState);
  };

  const handleDeleteSubject = (subjectName) => {
    const newState = JSON.parse(JSON.stringify(appState));
    newState.subjects = newState.subjects.filter((s) => s.name !== subjectName);
    if (newState.ongoingSubjects[subjectName]) {
      delete newState.ongoingSubjects[subjectName];
    }
    updateFirestoreState(newState);
  };

  const handleAddTest = (newTest) => {
    const newState = JSON.parse(JSON.stringify(appState));
    newState.testSeries.push(newTest);
    updateFirestoreState(newState);
  };

  const handleDeleteTest = (testId) => {
    const newState = JSON.parse(JSON.stringify(appState));
    newState.testSeries = newState.testSeries.filter((t) => t.id !== testId);
    updateFirestoreState(newState);
  };

  const toggleTheme = () =>
    updateFirestoreState({
      ...appState,
      theme: appState.theme === "light" ? "dark" : "light",
    });
  const handleTargetDateChange = (e) =>
    updateFirestoreState({ ...appState, targetDate: e.target.value });
  const handleOngoingSubjectsChange = (newOngoing) => {
    const newState = {
      ...appState,
      ongoingSubjects: newOngoing,
      todaysPlan: { date: "FORCE_REGEN", lessonIds: [] },
    };
    updateFirestoreState(newState);
  };
  const handleGlobalPyqLinkChange = (newLink) => {
    updateFirestoreState({ ...appState, globalPyqLink: newLink });
  };

  const editingSubject = useMemo(
    () => appState?.subjects.find((s) => s.name === editingSubjectName),
    [editingSubjectName, appState?.subjects]
  );

  const { todaysLessons, completedLast7Days, totalDailyTarget } =
    useMemo(() => {
      if (!appState)
        return {
          todaysLessons: [],
          completedLast7Days: 0,
          totalDailyTarget: 0,
        };

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
      const completedInLastWeek = Object.values(
        appState.completedLessons
      ).filter((c) => new Date(c.date) > sevenDaysAgo).length;

      const allLessons = appState.subjects.flatMap((s) => s.lessons);
      const lessonsForToday = appState.todaysPlan.lessonIds
        .map((id) => allLessons.find((l) => l.id === id))
        .filter(Boolean);

      const dailyTargetSum = Object.values(appState.ongoingSubjects).reduce(
        (sum, val) => sum + val,
        0
      );

      return {
        todaysLessons: lessonsForToday,
        completedLast7Days: completedInLastWeek,
        totalDailyTarget: dailyTargetSum,
      };
    }, [appState]);

  const todaysCompletionsCount = useMemo(() => {
    if (!appState) return 0;
    const today = getTodayString();
    return Object.values(appState.completedLessons).filter(
      (l) => l.date === today
    ).length;
  }, [appState?.completedLessons]);

  if (loadingData || !appState) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-gray-100 dark:bg-gray-900">
        <p className="text-lg">Loading your tracker...</p>
      </div>
    );
  }

  return (
    <>
      <style>{`
                /* Styles are identical to the previous version */
            `}</style>
      <div className="container mx-auto p-4 md:p-8 max-w-7xl">
        {/* ... The rest of the UI ... */}
      </div>
    </>
  );
};
