import datetime
import logging
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone

from email_outreach.models import AutomationSchedule, ClientSMTPConfig, EmailSendLog, Lead
from email_outreach.services.email import SecureEmailService
from email_outreach.utils import TokenService

logger = logging.getLogger(__name__)

# Days that must pass after the email for that stage before the next one is due.
# W1-Day1 has no prior email to count from — its due-ness is based on date_added instead.
STAGE_GAP_DAYS = {
    'W1-Day1': None,
    'W1-Day3': 2,
    'W1-Day7': 4,
    'W1-Day14': 7,
}

NEXT_STAGE = {
    'W1-Day1': 'W1-Day3',
    'W1-Day3': 'W1-Day7',
    'W1-Day7': 'W1-Day14',
    'W1-Day14': 'NON_RESPONSIVE',
}

NON_RESPONSIVE_AFTER_DAYS = 7


def send_drip_email_to_lead(lead, template_name=None, triggered_by='manual', attachments=None, custom_subject=None, custom_body=None):
    """
    Sends the drip email for a lead's current (or explicitly given) stage,
    advances nurture_status, records the activity, and logs the send.
    Shared by the manual "Send Drip" API view and the automated job so both
    paths behave identically.
    Returns (success: bool, detail: str).
    """
    from email_outreach.views.leads import DRIP_TEMPLATES

    if not lead.email:
        return False, "Lead does not have an email address configured."

    template_name = template_name or lead.nurture_status
    if template_name == 'custom':
        if not custom_subject or not custom_body:
            return False, "Subject and body are required for custom emails."
        subject = custom_subject
        body_text = custom_body
    else:
        if template_name not in DRIP_TEMPLATES:
            return False, f"Invalid or missing drip email template: {template_name}"
        tpl = DRIP_TEMPLATES[template_name]
        subject = tpl['subject']
        body_text = tpl['body'].replace('{{firstName}}', lead.first_name)

    smtp_config = ClientSMTPConfig.objects.filter(is_active=True).first()
    if not smtp_config:
        return False, "No active SMTP configuration found in database."

    from django.conf import settings
    unsub_base = getattr(settings, 'UNSUBSCRIBE_BASE_URL', 'http://localhost:8000')
    # Signed, expiring token — not a raw lead_id — so the link can't be used to
    # unsubscribe an arbitrary/guessed lead (see TokenService).
    unsub_token = TokenService.generate_token(smtp_config.client_id, lead.id)
    unsub_url = f"{unsub_base}/api/leads/unsubscribe/?token={unsub_token}"
    body = f"{body_text}\n\n---\nTo unsubscribe from future emails, visit: {unsub_url}"

    success = SecureEmailService.send_secure_email(
        smtp_config=smtp_config,
        subject=subject,
        body=body,
        recipient_list=[lead.email],
        attachments=attachments,
        headers={
            'List-Unsubscribe': f'<{unsub_url}>',
            'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        },
    )

    if not success:
        return False, "Failed to dispatch email via SMTP. Check SMTP configuration and network logs."

    now = timezone.now()
    lead.last_email_sent_at = now

    old_status = lead.nurture_status
    next_status = NEXT_STAGE.get(old_status, old_status)
    lead.nurture_status = next_status

    now_str = now.strftime("%d %b %Y, %H:%M")
    activities = list(lead.activities_json or [])
    tag = "(auto)" if triggered_by == 'automated' else "(manual)"
    activities.insert(0, {
        "type": "email",
        "text": f"Email sent {tag} - {template_name}",
        "desc": subject,
        "date": now_str,
    })
    if old_status != next_status:
        activities.insert(0, {
            "type": "system",
            "text": "Status updated",
            "desc": f"Nurture status progressed from {old_status} to {next_status}",
            "date": now_str,
        })
    lead.activities_json = activities
    lead.save()

    EmailSendLog.objects.create(
        client_id=smtp_config.client_id,
        patient_reference_id=f"lead_{lead.id}",
        reminder_type=template_name,
        target_event_date=datetime.date.today(),
        status='SUCCESS',
    )

    return True, f"Sent {template_name} to lead {lead.id}"


def find_due_leads():
    """Returns a list of Lead instances due for their next drip email right now."""
    now = timezone.now()
    due = []
    for lead in Lead.objects.exclude(nurture_status__in=['SIGNED_UP', 'OPTED_OUT', 'NON_RESPONSIVE']):
        if not lead.email:
            continue
        gap_days = STAGE_GAP_DAYS.get(lead.nurture_status)
        if lead.nurture_status == 'W1-Day1' and not lead.last_email_sent_at:
            if lead.date_added and lead.date_added <= now.date():
                due.append(lead)
            continue
        if gap_days is None or not lead.last_email_sent_at:
            continue
        if now >= lead.last_email_sent_at + datetime.timedelta(days=gap_days):
            due.append(lead)
    return due


def flip_stale_leads_to_non_responsive():
    """Marks W1-Day14 leads with no reply for NON_RESPONSIVE_AFTER_DAYS as NON_RESPONSIVE."""
    now = timezone.now()
    cutoff = now - datetime.timedelta(days=NON_RESPONSIVE_AFTER_DAYS)
    stale = Lead.objects.filter(nurture_status='W1-Day14', last_email_sent_at__lte=cutoff)
    flipped = 0
    for lead in stale:
        now_str = now.strftime("%d %b %Y, %H:%M")
        activities = list(lead.activities_json or [])
        activities.insert(0, {
            "type": "system",
            "text": "Status updated",
            "desc": f"No reply after {NON_RESPONSIVE_AFTER_DAYS} days — marked Non Responsive",
            "date": now_str,
        })
        lead.activities_json = activities
        lead.nurture_status = 'NON_RESPONSIVE'
        lead.save()
        flipped += 1
    return flipped


def run_due_drips():
    """Sends every currently-due drip email and flips stale Day14 leads to NON_RESPONSIVE."""
    sent, failed = 0, 0
    for lead in find_due_leads():
        success, detail = send_drip_email_to_lead(lead, triggered_by='automated')
        if success:
            sent += 1
        else:
            failed += 1
            logger.warning("Automated drip send failed for lead %s: %s", lead.id, detail)
    flipped = flip_stale_leads_to_non_responsive()
    logger.info("run_due_drips: sent=%s failed=%s flipped_to_non_responsive=%s", sent, failed, flipped)
    return {"sent": sent, "failed": failed, "flipped_to_non_responsive": flipped}



def claim_schedule_slot(schedule, now):
    """
    Shared claim primitive for any AutomationSchedule row (drip email, metrics
    snapshot, ...): if the schedule's run_at_time (in its own time_zone) has
    arrived today and hasn't already been claimed today, claims it and returns
    True. Caller must hold select_for_update() on `schedule` inside a
    transaction.atomic() block — that's what makes this safe against multiple
    Gunicorn workers checking at the same instant.
    """
    tz = ZoneInfo(schedule.time_zone)
    now_local = now.astimezone(tz)
    scheduled_today = datetime.datetime.combine(now_local.date(), schedule.run_at_time, tzinfo=tz)

    if now < scheduled_today:
        return False  # today's scheduled time hasn't arrived yet in this timezone
    if schedule.last_run_at is not None and schedule.last_run_at >= scheduled_today:
        return False  # already ran today's slot

    schedule.last_run_at = now
    schedule.save(update_fields=['last_run_at'])
    return True


def try_claim_run():
    """Claims the drip-email job's slot for today, if due. Returns True if claimed."""
    now = timezone.now()  # UTC-aware (USE_TZ=True)
    with transaction.atomic():
        schedule = AutomationSchedule.objects.select_for_update().filter(job_key='drip_email').first()
        if schedule is None:
            schedule = AutomationSchedule.objects.create(job_key='drip_email')
        return claim_schedule_slot(schedule, now)


def run_due_drips_if_scheduled():
    """Entry point for the background loop: only does real work once today's run_at_time has arrived."""
    if try_claim_run():
        return run_due_drips()
    return None


def run_due_drips_now():
    """
    Manual 'Send All' trigger: runs the exact same due-lead logic as the
    scheduled job (still respecting each lead's 2/4/7-day stage gaps — no
    lead is emailed out of turn), but immediately, without waiting for
    run_at_time or checking whether today's slot already ran.
    """
    return run_due_drips()
