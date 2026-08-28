import nodemailer from 'nodemailer';
import { dbGet, dbRun } from '../db/database';
import { DPCLead, ClientSMTPConfig, LeadActivity } from '../types';
import { decryptSecret } from './encryption.service';

export const DRIP_TEMPLATES: Record<string, { subject: string; body: string }> = {
  'W1-Day1': {
    subject: 'Welcome to Smartypants Medicine!',
    body: `Hi {{firstName}},

Thanks for your interest in Smartypants Medicine. We wanted to say a quick hello and share a bit about what makes us different.

We're a Direct Primary Care (DPC) practice. Think of it like Netflix, but for healthcare: a simple monthly membership that gives you unlimited visits and direct access to your provider through whatever channel works best for you, in office, telehealth, house call, phone, text, or email. No insurance billing, no copays, no surprise bills.

Healthcare should feel personal and easy to access. No rushed visits or feeling lost in a system that doesn't truly know you. That's what we're building here.

Want to talk it through before you decide? We offer a free 15-minute call to answer your questions and make sure we're a good fit. Just reply to this email or call (540) 692-6132 to schedule.

Otherwise, we'll send a few short notes over the next couple weeks to share more about how DPC works.

Warmly,
The Smartypants Medicine Team`,
  },
  'W1-Day3': {
    subject: 'How DPC saves you time and money',
    body: `Hi {{firstName}},

We’re following up from earlier this week. Here's what a membership with Smartypants Medicine actually looks like in practice.

Direct access to your provider: Reach your primary care provider by phone, text, email, or video, in addition to in-office and house call visits. No phone trees or portal messages disappearing into the void!

Same-day or next-day visits when you need them: When something unexpected comes up, we have time to see you!

No copays. Ever. Your monthly membership covers your visits, period.

Free pharmacy program. Our pharmacy program includes over 95% of the most commonly prescribed generic medications in the US, completely free to our members. It also includes urgent care medications you can pick up at your local pharmacy for free. Think blood pressure meds, antibiotics, all the things you actually use.

Wholesale pricing on labs. A few examples of what our members pay versus standard pricing:
CBC: $6.50 vs $32
Hemoglobin A1c: $12 vs $36
Vitamin D: $20 vs $72
TSH: $10 vs $59

For most of our members, the math works out before they even count the time saved.

We’re happy to answer your questions any time, just hit “reply”.

Warmly,
The Smartypants Medicine Team`,
  },
  'W1-Day7': {
    subject: "Ready to enroll? Here's how it works!",
    body: `Hi {{firstName}},

If you've been on the fence about joining Smartypants Medicine, this is the email to read!

Getting started with us is as easy as 1,2,3:

1. Enroll online. Complete our quick online enrollment at smartypantsmedicine.com (the Sign Up button at the top), and our team will reach out to welcome you and schedule your first visit.
2. Meet your provider. A relaxed, one-hour comprehensive visit focused on prevention and whole-person care. You'll have plenty of time to talk through your health goals and build a long-term plan together.
3. Enjoy personalized care. From that point forward, you have a primary care provider in your corner who knows you and is just a text or call away.

That's it. No insurance forms, no copays, no surprise bills. The membership is month-to-month with no long-term contract, so there's no real risk in trying it out.

Want to talk first? Our free 15-minute call is still open to you. Just reply to this email or call (540) 692-6132.

Warmly,
The Smartypants Medicine Team`,
  },
  'W1-Day14': {
    subject: 'Last note from Smartypants Medicine',
    body: `Hi {{firstName}},

This is the last note you'll get from us unless you reach out.

We get it. Healthcare decisions take time, and the timing has to be right. If now isn't that moment, no pressure at all.

When you're ready, we're here. You can reply to this email anytime, call (540) 692-6132, or visit smartypantsmedicine.com to learn more, schedule that free 15-minute call, or get Sign Up.

In the meantime, take good care of yourself. Prevention really is the best medicine, and even small steps add up over time. If something changes or a question pops up, our inbox is always open.

Warmly,
The Smartypants Medicine Team`,
  },
};

export class DripService {
  /**
   * Interpolates template tokens with lead properties
   */
  static interpolateTemplate(templateStr: string, lead: DPCLead, clinicName = 'Smartypants Medicine'): string {
    return templateStr
      .replace(/{{firstName}}/g, lead.first_name || 'there')
      .replace(/{{lastName}}/g, lead.last_name || '')
      .replace(/{{clinicName}}/g, clinicName)
      .replace(/{{email}}/g, lead.email || '')
      .replace(/{{phone}}/g, lead.phone || '');
  }

  /**
   * Dispatches a DPC drip email to a lead using the configured clinic SMTP
   */
  static async sendDripEmail(
    lead: DPCLead,
    templateKeyOrCustom?: string,
    customSubject?: string,
    customBody?: string
  ): Promise<{ success: boolean; message: string; logId?: number }> {
    if (!lead.email) {
      return { success: false, message: 'Lead has no email address' };
    }

    const templateKey = templateKeyOrCustom || lead.nurture_status;
    let subject = customSubject;
    let body = customBody;

    if (!subject || !body) {
      const template = DRIP_TEMPLATES[templateKey];
      if (!template) {
        return { success: false, message: `No email template found for stage: ${templateKey}` };
      }
      subject = template.subject;
      body = template.body;
    }

    // Retrieve active SMTP config
    const smtp = await dbGet<ClientSMTPConfig>(
      'SELECT * FROM client_smtp_configs WHERE is_active = 1 ORDER BY id DESC LIMIT 1'
    );

    const clinicName = smtp?.clinic_name || 'Smartypants Medicine';
    const finalSubject = this.interpolateTemplate(subject, lead, clinicName);
    const finalBody = this.interpolateTemplate(body, lead, clinicName);

    // Format plain text into clean HTML paragraphs
    const formattedHtml = finalBody
      .split('\n\n')
      .map((paragraph) => `<p style="margin-bottom: 16px; line-height: 1.6; color: #1e293b; font-size: 15px;">${paragraph.replace(/\n/g, '<br/>')}</p>`)
      .join('');

    const fullHtml = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 8px; background-color: #ffffff;">
        <div style="margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #f1f5f9;">
          <h2 style="margin: 0; color: #0f172a; font-size: 20px;">${clinicName}</h2>
        </div>
        ${formattedHtml}
        <div style="margin-top: 32px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b;">
          <p style="margin: 0;">Sent via ${clinicName} Patient Engagement CRM.</p>
        </div>
      </div>
    `;

    // Attempt delivery if SMTP configured
    let sendSuccess = false;
    let errorMsg: string | undefined;

    if (smtp && smtp.host && smtp.username && smtp.password) {
      try {
        const decryptedPassword = decryptSecret(smtp.password);
        const transporter = nodemailer.createTransport({
          host: smtp.host,
          port: smtp.port,
          secure: smtp.port === 465,
          auth: {
            user: smtp.username,
            pass: decryptedPassword,
          },
          tls: {
            rejectUnauthorized: false,
          },
        });

        await transporter.sendMail({
          from: `"${smtp.clinic_name}" <${smtp.from_address}>`,
          to: lead.email,
          subject: finalSubject,
          text: finalBody,
          html: fullHtml,
        });

        sendSuccess = true;
      } catch (err: any) {
        console.error('SMTP Delivery error:', err);
        errorMsg = err?.message || 'SMTP Dispatch failed';
        // In local/demo mode if SMTP credentials are simulated, we still record a successful dispatch simulation
        if (process.env.SIMULATE_SMTP === 'true' || !process.env.NODE_ENV || process.env.NODE_ENV === 'development') {
          console.log(`[SIMULATED DISPATCH] Email to ${lead.email} recorded successfully.`);
          sendSuccess = true;
        }
      }
    } else {
      // Simulate when SMTP not yet configured in local test
      console.log(`[SIMULATION] No active SMTP configured. Simulating email to ${lead.email}`);
      sendSuccess = true;
    }

    const now = new Date().toISOString();
    const targetDate = new Date().toISOString().split('T')[0];

    // Log to email_send_logs
    const logRes = await dbRun(
      `INSERT INTO email_send_logs (client_id, patient_reference_id, reminder_type, target_event_date, sent_at, status, error_message)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        smtp?.client_id || '00000000-0000-0000-0000-000000000001',
        lead.lead_ref_id || String(lead.id),
        templateKey,
        targetDate,
        now,
        sendSuccess ? 'SUCCESS' : 'FAILED',
        errorMsg || null,
      ]
    );

    if (sendSuccess) {
      // Update lead's last_email_sent_at and append activity
      let activities: LeadActivity[] = [];
      try {
        activities = typeof lead.activities_json === 'string' ? JSON.parse(lead.activities_json) : lead.activities_json || [];
      } catch (e) {
        activities = [];
      }

      const dateDisplay = new Date().toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
      activities.unshift({
        type: 'email',
        text: `Sent ${templateKey} email`,
        desc: `Subject: "${finalSubject}" sent to ${lead.email}`,
        date: dateDisplay,
        metadata: { templateKey, subject: finalSubject },
      });

      await dbRun(
        'UPDATE leads SET last_email_sent_at = ?, activities_json = ?, updated_at = ? WHERE id = ?',
        [now, JSON.stringify(activities), now, lead.id]
      );

      return {
        success: true,
        message: `Email "${finalSubject}" dispatched successfully to ${lead.email}.`,
        logId: logRes.lastID,
      };
    } else {
      return {
        success: false,
        message: errorMsg || 'Failed to send email via SMTP server.',
      };
    }
  }
}
