import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { TopNav } from "./components/layout/TopNav";
import { CommandPalette } from "./components/search/CommandPalette";
import { lessons } from "./course";
import { useThemeClass } from "./hooks/useThemeClass";
import { Home } from "./pages/Home";
import { LessonPage } from "./pages/LessonPage";
import { NotFound } from "./pages/NotFound";
import { Placeholder } from "./pages/Placeholder";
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
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/learn" element={<LearnIndex />} />
          <Route path="/learn/:id" element={<LessonPage />} />
          <Route
            path="/practice"
            element={
              <Placeholder
                title="Practice"
                text="Short challenges built on the same simulations: checkout errors hit 30%, what do you change? Apply a fix in the sandbox and pass when the metrics say so."
              />
            }
          />
          <Route
            path="/design-lab"
            element={
              <Placeholder
                title="Design Lab"
                text="A blank canvas: drag in load balancers, services, caches and queues, wire them up, set traffic, and watch your own design run. Share it with a link."
              />
            }
          />
          <Route
            path="/cheatsheets"
            element={
              <Placeholder
                title="Cheatsheets"
                text="One page per module: the key numbers, trade-offs and interview talking points, linked from each lesson's recap."
              />
            }
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </BrowserRouter>
  );
}
