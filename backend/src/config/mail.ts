import nodemailer from 'nodemailer';

export interface SMTPConfig {
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
  fromEmail: string;
}

export function createTransporter(config: SMTPConfig) {
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465, // true for 465, false for other ports
    auth: {
      user: config.smtpUser,
      pass: config.smtpPass,
    },
    connectionTimeout: 30000, // 30s connection timeout for cloud networks
    greetingTimeout: 30000,
    socketTimeout: 30000,
    dnsTimeout: 15000,
    tls: {
      rejectUnauthorized: false,
    },
  });
}

export async function createEtherealAccount() {
  const testAccount = await nodemailer.createTestAccount();
  return {
    smtpHost: testAccount.smtp.host,
    smtpPort: testAccount.smtp.port,
    smtpUser: testAccount.user,
    smtpPass: testAccount.pass,
    fromEmail: testAccount.user,
  };
}
