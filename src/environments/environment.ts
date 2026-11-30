export const environment = {
  production: false,
  get endpoint(): string {
    return (window as any)._appConfigEndpoint || 'http://localhost:5154/api/';
  },
  get googleAnalyticsId(): string {
    return (window as any)._appConfigAnalyticsId || '';
  }
};