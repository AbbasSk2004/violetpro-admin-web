import { apiClient, configureApiHandlers, normalizeApiError } from './client';
import { authApi } from './auth';
import { usersApi } from './users';
import { companiesApi } from './companies';
import { companyInfoApi } from './company_info';
import { aboutApi } from './about';
import { servicesApi } from './services';
import { impactsApi } from './impacts';
import { faqApi } from './faq';
import { galleryApi } from './gallery';
import { missionApi } from './mission';
import { visionApi } from './vision';
import { productCategoriesApi } from './product_categories';
import { productsApi } from './products';
import { contactMessagesApi } from './contact_messages';
import { testimonialsApi } from './testimonials';
import { uploadsApi } from './uploads';

// Barrel: every domain module reuses the SINGLE ApiClient (no duplicated
// Axios configuration, token handling, or error parsing). Feature code
// imports from '@/api' as `api.<module>.<method>` — the exact shape it has
// always had, so no call site changes.

export { apiClient, configureApiHandlers, normalizeApiError };
export type { NormalizedApiError } from './client';

export const api = {
  login: authApi.login,
  logout: authApi.logout,
  me: authApi.me,

  users: usersApi,
  companies: companiesApi,
  companyInfo: companyInfoApi,
  about: aboutApi,
  services: servicesApi,
  impacts: impactsApi,
  faq: faqApi,
  gallery: galleryApi,
  mission: missionApi,
  vision: visionApi,
  productCategories: productCategoriesApi,
  products: productsApi,
  contactMessages: contactMessagesApi,
  testimonials: testimonialsApi,
  uploads: uploadsApi,
};
