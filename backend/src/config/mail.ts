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

export async function sendMailWithFallback(config: SMTPConfig, mailOptions: any) {
  // Primary attempt with configured port
  const primaryTransporter = createTransporter(config);
  try {
    return await primaryTransporter.sendMail(mailOptions);
  } catch (err: any) {
    console.warn(`Primary SMTP transport on ${config.smtpHost}:${config.smtpPort} failed (${err.message}). Trying fallback port...`);

    // Try alternate port (587 <-> 465)
    const fallbackPort = config.smtpPort === 587 ? 465 : 587;
    const fallbackTransporter = createTransporter({
      ...config,
      smtpPort: fallbackPort,
    });

    try {
      return await fallbackTransporter.sendMail(mailOptions);
    } catch (fallbackErr: any) {
      console.warn(`Fallback SMTP transport on ${config.smtpHost}:${fallbackPort} failed (${fallbackErr.message}).`);

      // If Ethereal test account and cloud network blocks SMTP ports, generate on-demand fresh Ethereal test account
      if (config.smtpHost.includes('ethereal')) {
        try {
          console.log('Generating fresh Ethereal test transport for cloud host...');
          const fresh = await createEtherealAccount();
          const freshTransporter = createTransporter({ ...fresh, smtpPort: 465 });
          return await freshTransporter.sendMail(mailOptions);
        } catch (freshErr: any) {
          throw fallbackErr;
        }
      }

      throw fallbackErr;
    }
  }
}

export async function createEtherealAccount() {
  const testAccount = await nodemailer.createTestAccount();
  return {
    smtpHost: testAccount.smtp.host,
    smtpPort: 465, // Use SSL port 465 for reliable cloud delivery
    smtpUser: testAccount.user,
    smtpPass: testAccount.pass,
    fromEmail: testAccount.user,
  };
}
