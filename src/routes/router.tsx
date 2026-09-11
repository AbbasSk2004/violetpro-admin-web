import { createBrowserRouter } from 'react-router-dom';
import { ROUTE_PATHS } from '@/config/constants';
import { RequireAuth, RequirePermission } from '@/routes/guards';
import { AppLayout } from '@/layouts/app_layout';

import LoginPage from '@/pages/login_page';
import DashboardPage from '@/pages/dashboard_page';
import UsersPage from '@/pages/users_page';
import CompaniesPage from '@/pages/companies_page';
import CompanyInfoPage from '@/pages/company_info_page';
import AboutPage from '@/pages/about_page';
import ServicesPage from '@/pages/services_page';
import ImpactsPage from '@/pages/impacts_page';
import FaqPage from '@/pages/faq_page';
import GalleryPage from '@/pages/gallery_page';
import MissionPage from '@/pages/mission_page';
import VisionPage from '@/pages/vision_page';
import ProductCategoriesPage from '@/pages/product_categories_page';
import ProductsPage from '@/pages/products_page';
import ContactMessagesPage from '@/pages/contact_messages_page';
import TestimonialsPage from '@/pages/testimonials_page';
import NotFoundPage from '@/pages/not_found_page';

export const router = createBrowserRouter([
  {
    path: ROUTE_PATHS.login,
    element: <LoginPage />,
  },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AppLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'users', element: <RequirePermission permission="view user"><UsersPage /></RequirePermission> },
      { path: 'companies', element: <RequirePermission permission="view company"><CompaniesPage /></RequirePermission> },
      { path: 'company-info', element: <RequirePermission permission="view companyInfo"><CompanyInfoPage /></RequirePermission> },
      { path: 'about', element: <RequirePermission permission="view about"><AboutPage /></RequirePermission> },
      { path: 'services', element: <RequirePermission permission="view service"><ServicesPage /></RequirePermission> },
      { path: 'impacts', element: <RequirePermission permission="view impact"><ImpactsPage /></RequirePermission> },
      { path: 'faq', element: <RequirePermission permission="view faq"><FaqPage /></RequirePermission> },
      { path: 'gallery', element: <RequirePermission permission="view gallery"><GalleryPage /></RequirePermission> },
      { path: 'mission', element: <RequirePermission permission="view mission"><MissionPage /></RequirePermission> },
      { path: 'vision', element: <RequirePermission permission="view vision"><VisionPage /></RequirePermission> },
      { path: 'product-categories', element: <RequirePermission permission="view product_categories"><ProductCategoriesPage /></RequirePermission> },
      { path: 'products', element: <RequirePermission permission="view products"><ProductsPage /></RequirePermission> },
      { path: 'contact-messages', element: <RequirePermission permission="view contact"><ContactMessagesPage /></RequirePermission> },
      { path: 'testimonials', element: <RequirePermission permission="view testimonials"><TestimonialsPage /></RequirePermission> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
