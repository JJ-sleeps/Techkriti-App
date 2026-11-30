// The one list of Firestore collection names (docs/PLAN.md, Revision 2 §1).
export const COL = {
  // website-owned (techkriti27 rules already cover these)
  users: 'users',
  registrations: 'registrations',
  teams: 'teams',
  payments: 'payments',
  paymentRefs: 'paymentRefs',
  receipts: 'receipts',
  // app features (rules in docs/PLAN.md §2.8)
  announcements: 'announcements',
  schedule: 'schedule',
  catalog: 'catalog',
  pois: 'pois',
  results: 'results',
  checkins: 'checkins',
  auditLog: 'auditLog',
  fcmTokens: 'fcmTokens',
  passIndex: 'passIndex',
  config: 'config',
} as const;
