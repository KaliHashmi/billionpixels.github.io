import { DEMO_ACCEPTED_BY } from '../domain/branding';
import { acceptTerms } from '../domain/legal';
import { createDemoCompany } from '../domain/seed';

/** A fresh demo company, for someone who accepted the terms (on the welcome page, or for their own company). */
export const newDemo = () => acceptTerms(createDemoCompany(), { name: DEMO_ACCEPTED_BY });
