export interface User {
  id: string;
  googleId?: string;
  name: string;
  email: string;
  avatar?: string;
}

export interface Sender {
  id: string;
  name: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  fromEmail: string;
  createdAt: string;
}

export type EmailStatus = 'SCHEDULED' | 'PROCESSING' | 'SENT' | 'FAILED';

export interface Email {
  id: string;
  userId: string;
  senderId: string;
  sender?: Sender;
  recipient: string;
  subject: string;
  body: string;
  scheduledAt: string;
  sentAt?: string;
  status: EmailStatus;
  bullJobId?: string;
  etherealPreviewUrl?: string;
  errorMessage?: string;
  createdAt: string;
}

export interface SchedulePayload {
  subject: string;
  body: string;
  recipients: string[];
  startTime?: string;
  delayBetweenEmails: number;
  hourlyLimit: number;
  senderId: string;
}
