import { BottomNav } from './components/BottomNav'
import { TopBar } from './components/TopBar'
import { CalendarPage } from './pages/CalendarPage'
import { NewTripPage } from './pages/NewTripPage'
import { PlannerPage } from './pages/PlannerPage'
import { ResearchPage } from './pages/ResearchPage'
import { SharedPage } from './pages/SharedPage'
import { TripPage } from './pages/TripPage'
import { WelcomePage } from './pages/WelcomePage'
import { useRoute, type Route } from './routing'
import { CaptureLayer } from './attachments/CaptureLayer'
import { ConflictDialog } from './sync/ConflictDialog'
import { PrintLayer } from './print/PrintLayer'

function Page({ route }: { route: Route }) {
  switch (route) {
    case 'home':
      return <WelcomePage />
    case 'new':
      return <NewTripPage />
    case 'trip':
      return <TripPage />
    case 'research':
      return <ResearchPage />
    case 'planner':
      return <PlannerPage />
    case 'calendar':
      return <CalendarPage />
    case 'shared':
      return <SharedPage />
  }
}

export function App() {
  const route = useRoute()
  return (
    <>
      <TopBar route={route} />
      <main className="px-4 pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-4 print:p-0">
        <Page route={route} />
      </main>
      <BottomNav route={route} />
      <CaptureLayer />
      <PrintLayer />
      <ConflictDialog />
    </>
  )
}
