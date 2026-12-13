import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";
import { MobileTabBar } from "./components/layout/MobileTabBar";
import { TopNav } from "./components/layout/TopNav";
import { CommandPalette } from "./components/search/CommandPalette";
import { lessons } from "./course";
import { useThemeClass } from "./hooks/useThemeClass";
import { Home } from "./pages/Home";
import { LessonPage } from "./pages/LessonPage";
import { NotFound } from "./pages/NotFound";
import { DesignLab } from "./pages/DesignLab";
import { WorkHome, WorkItemPage } from "./pages/work/WorkPages";
import { CodingHome } from "./pages/coding/CodingHome";
import { OutputPage } from "./pages/coding/OutputPage";
import { ConceptPage } from "./pages/databases/ConceptPage";
import { DatabasesHome } from "./pages/databases/DatabasesHome";
import { DbProblemPage } from "./pages/databases/DbProblemPage";
import { FaqPage } from "./pages/databases/FaqPage";
import { PlaygroundPage } from "./pages/databases/PlaygroundPage";
import { PatternPage } from "./pages/coding/PatternPage";
import { ProblemPage } from "./pages/coding/ProblemPage";
import { CheatsheetPage } from "./pages/cheatsheets/CheatsheetPage";
import { CheatsheetsHome } from "./pages/cheatsheets/CheatsheetsHome";
import { ChallengePage } from "./pages/practice/ChallengePage";
import { PracticeHome } from "./pages/practice/PracticeHome";
import { QuizPage } from "./pages/practice/QuizPage";
import { useUiStore } from "./store/uiStore";

function LearnIndex() {
  const last = useUiStore((s) => s.lastLessonId) ?? lessons[0].id;
  return <Navigate to={`/learn/${last}`} replace />;
}

export default function App() {
  useThemeClass();
  return (
    <BrowserRouter>
      <TopNav />
      <CommandPalette />
      <main className="pb-[calc(3.75rem+env(safe-area-inset-bottom))] md:pb-0 print:pb-0">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/learn" element={<LearnIndex />} />
          <Route path="/learn/:id" element={<LessonPage />} />
          <Route path="/coding" element={<CodingHome />} />
          <Route path="/coding/output" element={<OutputPage />} />
          <Route path="/coding/:patternId" element={<PatternPage />} />
          <Route path="/coding/:patternId/:problemId" element={<ProblemPage />} />
          <Route path="/databases" element={<DatabasesHome />} />
          <Route path="/databases/learn/:conceptId" element={<ConceptPage />} />
          <Route path="/databases/practice/:problemId" element={<DbProblemPage />} />
          <Route path="/databases/faq" element={<FaqPage />} />
          <Route path="/databases/playground" element={<PlaygroundPage />} />
          <Route path="/work" element={<WorkHome />} />
          <Route path="/work/:itemId" element={<WorkItemPage />} />
          <Route path="/practice" element={<PracticeHome />} />
          <Route path="/practice/quiz/:moduleId" element={<QuizPage />} />
          <Route path="/practice/:id" element={<ChallengePage />} />
          <Route path="/design-lab" element={<DesignLab />} />
          <Route path="/cheatsheets" element={<CheatsheetsHome />} />
          <Route path="/cheatsheets/:moduleId" element={<CheatsheetPage />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <MobileTabBar />
      <Analytics />
    </BrowserRouter>
  );
}
