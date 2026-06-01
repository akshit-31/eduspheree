import apiClient from './client';

export interface SubscriptionStatus {
  active: boolean;
  daysRemaining: number;
  status: string;
  expiresAt?: string;
  message: string;
}

export const subscriptionAPI = {
  getStatus: async (): Promise<SubscriptionStatus> => {
    try {
      const response = await apiClient.get('/subscription');
      return response.data;
    } catch (error) {
      console.error('Failed to get subscription status:', error);
      // Fail open: assume active if API call fails
      return {
        active: true,
        daysRemaining: 999,
        status: 'UNKNOWN',
        message: 'Could not verify subscription status. Assuming active.',
      };
    }
  },
};
