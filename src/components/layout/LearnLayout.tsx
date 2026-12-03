import { AnimatePresence, motion } from "framer-motion";
import { useUiStore } from "../../store/uiStore";
import { CourseSidebar } from "./CourseSidebar";

/** Course sidebar (fixed on desktop, a drawer on small screens) + page content. */
export function LearnLayout({
  currentId,
  children,
}: {
  currentId?: string;
  children: React.ReactNode;
}) {
  const sidebarOpen = useUiStore((s) => s.sidebarOpen);
  const setSidebarOpen = useUiStore((s) => s.setSidebarOpen);

  return (
    <div className="flex">
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[290px] shrink-0 border-r border-line lg:block">
        <CourseSidebar key={currentId} currentId={currentId} />
      </aside>
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            className="fixed inset-0 z-40 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <div className="absolute inset-0 bg-black/50" onClick={() => setSidebarOpen(false)} />
            <motion.aside
              className="absolute inset-y-0 left-0 w-[300px] border-r border-line bg-bg"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ type: "tween", duration: 0.2 }}
            >
              <CourseSidebar currentId={currentId} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
