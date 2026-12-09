import { Navigate, Route, Routes } from 'react-router-dom';
import { EmailsListManagerPage } from '../pages/list-emails-manager-page/list-emails-manager-page';
import { EmailPreviewManagerPage } from '../pages/preview-email-manager-page/preview-email-manager-page';

/**
 * Every e-mail the backend sends, mounted at `/emails`: the list (`?category=` filters it) and one
 * e-mail's preview with sample values, by its template's name.
 */
export const AdminEmailsRoutes = () => {
  return (
    <Routes>
      <Route index element={<EmailsListManagerPage />} />
      <Route path=":templateName" element={<EmailPreviewManagerPage />} />
      <Route path="*" element={<Navigate to="/emails" replace />} />
    </Routes>
  );
};
