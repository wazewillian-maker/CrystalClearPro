import { onboardingService } from "./onboarding-service";

type FirstAccessInput = {
  companyName: string;
  ownerName: string;
  email: string;
  phone: string;
  password: string;
};

let firstAccessCreationInProgress = false;

export const firstAccessService = {
  async hasConfiguredOwner() {
    // Onboarding is tenant-scoped and intentionally does not disclose whether
    // another company already exists.
    return false;
  },

  async createFirstOwner(input: FirstAccessInput) {
    firstAccessCreationInProgress = true;
    try {
      return await onboardingService.createCompanyOwner(input);
    } finally {
      firstAccessCreationInProgress = false;
    }
  },
};

export function isFirstAccessCreationInProgress() {
  return firstAccessCreationInProgress;
}
