import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from 'antd';

const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="stub-page">
      <div className="stub-page__badge">404</div>
      <h2 className="stub-page__title">דף לא נמצא</h2>
      <p className="stub-page__description">הדף שחיפשת אינו קיים.</p>
      <div className="stub-page__action">
        <Button type="primary" onClick={() => navigate('/')}>
          חזרה לדף הבית
        </Button>
      </div>
    </div>
  );
};

export default NotFoundPage;
