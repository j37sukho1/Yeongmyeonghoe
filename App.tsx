import React, { useState } from 'react';
import { ViewState } from './types';
import MainPage from './components/MainPage';
import RulesPage from './components/RulesPage';
import DuesPage from './components/DuesPage';
import MembersPage from './components/MembersPage';

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.MAIN);

  const renderView = () => {
    switch (currentView) {
      case ViewState.MAIN:
        return <MainPage onNavigate={setCurrentView} />;
      case ViewState.RULES:
        return <RulesPage onBack={() => setCurrentView(ViewState.MAIN)} />;
      case ViewState.DUES:
        return <DuesPage onBack={() => setCurrentView(ViewState.MAIN)} />;
      case ViewState.MEMBERS:
        return <MembersPage onBack={() => setCurrentView(ViewState.MAIN)} />;
      default:
        return <MainPage onNavigate={setCurrentView} />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {renderView()}
    </div>
  );
};

export default App;