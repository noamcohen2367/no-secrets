import React from 'react';
import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

const AppLayout: React.FC = () => {
  return (
    <div className="app-layout">
      {/* RTL flex row → Sidebar appears on the RIGHT */}
      <Sidebar />
      <main className="app-layout__main">
        <div className="app-layout__content">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default AppLayout;
