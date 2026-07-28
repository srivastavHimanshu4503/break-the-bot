export interface BadgeData {
  displayName: string;
  role: string;
  eventName?: string;
  qrCodeBase64?: string;
  // Extensibility for future updates
  uid?: string;
  clearance?: string;
  team?: string;
  level?: string;
}
