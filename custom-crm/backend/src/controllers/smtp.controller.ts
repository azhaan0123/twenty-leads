import { Request, Response } from 'express';
import nodemailer from 'nodemailer';
import { dbGet, dbRun } from '../db/database';
import { ClientSMTPConfig } from '../types';
import { encryptSecret, decryptSecret } from '../services/encryption.service';

export class SmtpController {
  static async getConfig(req: Request, res: Response) {
    try {
      const config = await dbGet<ClientSMTPConfig>(
        'SELECT * FROM client_smtp_configs WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
      );
      if (!config) {
        return res.json({
          client_id: '00000000-0000-0000-0000-000000000001',
          clinic_name: 'Smartypants Medicine',
          from_address: '',
          host: 'smtp.gmail.com',
          port: 587,
          username: '',
          has_password: false,
          use_ssl: true,
          is_active: true,
        });
      }

      res.json({
        ...config,
        password: undefined, // Never leak raw password
        has_password: Boolean(config.password),
        use_ssl: Boolean(config.use_ssl),
        is_active: Boolean(config.is_active),
      });
    } catch (err: any) {
      res.status(500).json({ error: err.message || 'Failed to fetch SMTP config' });
    }
  }

  static async saveConfig(req: Request, res: Response) {
    try {
      const {
        client_id = '00000000-0000-0000-0000-000000000001',
        clinic_name = 'Smartypants Medicine',
        from_address,
        host = 'smtp.gmail.com',
        port = 587,
        username,
        password,
        use_ssl = true,
      } = req.body;

      if (!from_address || !username) {
        return res.status(400).json({ error: 'from_address and username are required' });
      }

      const existing = await dbGet<ClientSMTPConfig>(
        'SELECT * FROM client_smtp_configs WHERE client_id = ?',
        [client_id]
      );

      let encryptedPass = existing?.password || '';
      if (password) {
        const cleanedPass = password.replace(/\s+/g, '');
        encryptedPass = encryptSecret(cleanedPass);
      }

      if (existing) {
        await dbRun(
          `UPDATE client_smtp_configs SET
            clinic_name = ?, from_address = ?, host = ?, port = ?,
            username = ?, password = ?, use_ssl = ?, is_active = 1
          WHERE client_id = ?`,
          [clinic_name, from_address, host, port, username, encryptedPass, use_ssl ? 1 : 0, client_id]
        );
      } else {
        await dbRun(
          `INSERT INTO client_smtp_configs (
            client_id, clinic_name, from_address, host, port, username, password, use_ssl, is_active
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
          [client_id, clinic_name, from_address, host, port, username, encryptedPass, use_ssl ? 1 : 0]
        );
      }

      res.json({
        success: true,
        message: 'SMTP Configuration saved securely.',
        config: {
          client_id,
          clinic_name,
          from_address,
          host,
          port,
          username,
          has_password: Boolean(encryptedPass),
          use_ssl,
        },
      });
    } catch (err: any) {
      console.error('Error saving SMTP config:', err);
      res.status(500).json({ error: err.message || 'Failed to save SMTP config' });
    }
  }

  static async testConnection(req: Request, res: Response) {
    try {
      const config = await dbGet<ClientSMTPConfig>(
        'SELECT * FROM client_smtp_configs WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
      );
      if (!config || !config.password) {
        return res.status(400).json({ error: 'No active SMTP credentials configured' });
      }

      const decryptedPassword = decryptSecret(config.password);
      const transporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465,
        auth: {
          user: config.username,
          pass: decryptedPassword,
        },
      });

      await transporter.verify();
      res.json({ success: true, message: 'SMTP connection verified successfully!' });
    } catch (err: any) {
      res.status(400).json({ success: false, error: err.message || 'SMTP verification failed' });
    }
  }
}
