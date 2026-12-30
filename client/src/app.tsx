import React, { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

import HomePage from '@client/src/pages/home';
import { Skeleton } from '@client/src/components/ui/skeleton';
import Layout from './components/Layout';
import NotFound from './pages/NotFound/NotFound';

const SurveyPage = lazy(() => import('@client/src/pages/survey'));
const AdminLoginPage = lazy(() => import('@client/src/pages/admin/login'));
const AdminLayout = lazy(() => import('@client/src/pages/admin/layout'));
const AdminDashboardPage = lazy(() => import('@client/src/pages/admin/dashboard'));
const AdminExamsPage = lazy(() => import('@client/src/pages/admin/exams'));
const AdminExamDetailPage = lazy(() => import('@client/src/pages/admin/exam-detail'));
const AdminSurveysPage = lazy(() => import('@client/src/pages/admin/surveys'));
const AdminSurveyEditorPage = lazy(() => import('@client/src/pages/admin/survey-editor'));
const AdminSurveyResultsPage = lazy(() => import('@client/src/pages/admin/survey-results'));
const AdminSettingsPage = lazy(() => import('@client/src/pages/admin/settings'));

const PageFallback = () => (
  <div className="mx-auto w-full max-w-5xl space-y-4 p-6">
    <Skeleton className="h-8 w-1/3" />
    <Skeleton className="h-4 w-2/3" />
    <div className="grid gap-4 sm:grid-cols-2">
      <Skeleton className="h-36 w-full rounded-xl" />
      <Skeleton className="h-36 w-full rounded-xl" />
    </div>
  </div>
);

const page = (node: ReactNode) => <Suspense fallback={<PageFallback />}>{node}</Suspense>;

const RoutesComponent = () => {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="survey/:code" element={page(<SurveyPage />)} />
      </Route>
      <Route path="admin/login" element={page(<AdminLoginPage />)} />
      <Route path="admin" element={page(<AdminLayout />)}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={page(<AdminDashboardPage />)} />
        <Route path="exams" element={page(<AdminExamsPage />)} />
        <Route path="exams/:id" element={page(<AdminExamDetailPage />)} />
        <Route path="surveys" element={page(<AdminSurveysPage />)} />
        <Route path="surveys/new" element={page(<AdminSurveyEditorPage />)} />
        <Route path="surveys/:id/edit" element={page(<AdminSurveyEditorPage />)} />
        <Route path="surveys/:id/results" element={page(<AdminSurveyResultsPage />)} />
        <Route path="settings" element={page(<AdminSettingsPage />)} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
};

export default RoutesComponent;
