import { useEffect, type ReactNode } from 'react';

import { Shell } from './shell/Shell';
import { SignIn } from './pages/SignIn';
import { Placeholder } from './pages/Placeholder';
import { Home } from './pages/home/Home';
import { EntryPage } from './pages/entry/Entry';
import { KanjiDetail } from './pages/kanji/KanjiDetail';
import { LessonPage, Lessons } from './pages/lessons/Lessons';
import { Search } from './pages/lessons/Search';
import { PracticeHub } from './pages/practice/PracticeHub';
import { Teclear } from './pages/add/Teclear';
import { Settings } from './pages/settings/Settings';
import { Review } from './pages/review/Review';
import { Inbox } from './pages/inbox/Inbox';
import { TableView } from './pages/table/Table';
import { KanjiWall } from './pages/kanji/KanjiWall';
import { Reader } from './pages/reader/Reader';
import { Progress } from './pages/progress/Progress';
import { StudySheet } from './pages/sheets/StudySheet';
import { PracticeSheet } from './pages/sheets/PracticeSheet';
import { ClassMode, StartClass } from './pages/class/ClassMode';
import { EndOfClass } from './pages/class/EndOfClass';
import { ClassReviewPage } from './pages/class/ClassReview';
import { Writing } from './pages/practice/Writing';
import { ReadingPractice } from './pages/practice/ReadingPractice';
import { loadDictionary } from '@/data/dictionary';
import { useStore } from '@/data/store';
import { flushExplainQueue } from '@/lib/gemini';
import { kvgRecognizer } from '@/lib/recognize';
import { setRecognizer } from '@/lib/recognizer';
import { startSync, useAuthUser } from '@/lib/sync';
import { useRoute, type Route } from '@/router';

startSync();
setRecognizer(kvgRecognizer);

export default function App() {
  const hydrated = useStore((s) => s.hydrated);
  const user = useAuthUser();
  const route = useRoute();

  useEffect(() => {
    if (!hydrated) return;
    flushExplainQueue();
    loadDictionary().then(() => useStore.getState().reenrich());
  }, [hydrated]);

  // Blank while the saved data or the sign-in state load (a fraction of a second).
  if (!hydrated || (user === undefined && !(import.meta.env.DEV && (globalThis as { __skipAuth?: boolean }).__skipAuth))) return null;
  // The app needs the account: nothing else is reachable until someone signs in.
  // (Development only: screenshots can skip sign-in. Removed from production builds.)
  if (!user && !(import.meta.env.DEV && (globalThis as { __skipAuth?: boolean }).__skipAuth)) return <SignIn />;

  const { node, bare } = page(route);
  return <Shell bare={bare}>{node}</Shell>;
}

/** Route → page. `bare` pages draw their own full-screen frame. */
function page(route: Route): { node: ReactNode; bare?: boolean } {
  const [head, arg] = route.parts;
  switch (head ?? '') {
    case '':
      return { node: <Home /> };
    case 'lecciones':
      return { node: <Lessons /> };
    case 'leccion':
      return { node: <LessonPage key={arg} id={arg ?? ''} unsureOnly={route.query.get('filtro') === 'dudas'} /> };
    case 'buscar':
      return { node: <Search /> };
    case 'repasar':
      return { node: <PracticeHub /> };
    case 'teclear':
      return { node: <Teclear /> };
    case 'ajustes':
      return { node: <Settings /> };
    case 'entrada':
      return { node: <EntryPage key={arg} id={arg ?? ''} /> };
    case 'kanji':
      if (arg) return { node: <KanjiDetail key={arg} char={arg} /> };
      return { node: <KanjiWall /> };
    case 'repaso':
      // A new query (e.g. "5 min" from the empty state) starts a new session.
      return { node: <Review key={route.query.toString()} query={route.query} /> };
    case 'bandeja':
      return { node: <Inbox /> };
    case 'tabla':
      return { node: <TableView /> };
    case 'lector':
      return { node: <Reader /> };
    case 'progreso':
      return { node: <Progress /> };
    case 'hoja':
      return { node: <StudySheet key={arg} id={arg ?? ''} />, bare: true };
    case 'hoja-practica':
      return { node: <PracticeSheet /> };
    case 'clase':
      if (arg === 'empezar') return { node: <StartClass /> };
      if (arg === 'fin') return { node: <EndOfClass /> };
      return { node: <ClassMode /> };
    case 'repaso-clase':
      return { node: <ClassReviewPage key={arg} id={arg ?? ''} /> };
    case 'escritura':
      return { node: <Writing key={route.query.toString()} chars={route.query.get('chars') ?? undefined} /> };
    case 'leer':
      return { node: <ReadingPractice key={route.query.toString()} ids={route.query.get('ids') ?? undefined} /> };
    default:
      return { node: <Placeholder name={route.path} /> };
  }
}
