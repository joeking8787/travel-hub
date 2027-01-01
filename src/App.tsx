import { BottomNav } from './components/BottomNav'
import { TopBar } from './components/TopBar'
import { EmptyPage } from './pages/EmptyPage'
import { NewTripPage } from './pages/NewTripPage'
import { SharedPage } from './pages/SharedPage'
import { TripPage } from './pages/TripPage'
import { WelcomePage } from './pages/WelcomePage'
import { useRoute, type Route } from './routing'
import { CaptureLayer } from './attachments/CaptureLayer'

function Page({ route }: { route: Route }) {
  switch (route) {
    case 'home':
      return <WelcomePage />
    case 'new':
      return <NewTripPage />
    case 'trip':
      return <TripPage />
    case 'research':
      return <EmptyPage title="Research" description="Collect notes and screenshots before you plan." />
    case 'planner':
      return <EmptyPage title="Day Planner" description="Arrange each day, from morning to late supper." />
    case 'doc':
      return <EmptyPage title="Edit Doc" description="Read and edit the whole trip as one document." />
    case 'calendar':
      return <EmptyPage title="Calendar" description="See every day and stay at a glance." />
    case 'shared':
      return <SharedPage />
  }
}

export function App() {
  const route = useRoute()
  return (
    <>
      <TopBar route={route} />
      <main className="px-4 pb-[calc(76px+env(safe-area-inset-bottom))] md:pb-4">
        <Page route={route} />
      </main>
      <BottomNav route={route} />
      <CaptureLayer />
    </>
  )
}
