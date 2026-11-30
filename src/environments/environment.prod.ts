export const environment = {
  production: true,
  get endpoint(): string {
    return (window as any)._appConfigEndpoint || '';
  },
  get googleAnalyticsId(): string {
    return (window as any)._appConfigAnalyticsId || '';
  }
};