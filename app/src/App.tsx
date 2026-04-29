import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { Dashboard } from './components/Dashboard';
import { WorkOrders } from './components/WorkOrders';
import { AIAssistant } from './components/AIAssistant';
import { StoreProvider, useStore } from './store';

function Body() {
  const { route, assistantOpen } = useStore();
  return (
    <div className="app-body">
      <Sidebar />
      <main className="app-main">
        {route === 'dashboard' ? <Dashboard /> : <WorkOrders />}
      </main>
      <aside className={`app-assistant ${assistantOpen ? '' : 'collapsed'}`}>
        {assistantOpen && <AIAssistant />}
      </aside>
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <div className="app-shell">
        <TopBar />
        <Body />
      </div>
    </StoreProvider>
  );
}
