import datetime

from django.db import models
from .fields import EncryptedCharField

class ClientSMTPConfig(models.Model):
    client_id = models.UUIDField(unique=True, help_text="External practice/DPC ID")
    clinic_name = models.CharField(max_length=255, default='Our Clinic', help_text="Tenant name for email templates")
    from_address = models.EmailField(help_text="The email address to send from")
    host = models.CharField(max_length=255)
    port = models.IntegerField()
    username = models.CharField(max_length=255)
    password = EncryptedCharField(help_text="Store hashed/encrypted in production")
    use_ssl = models.BooleanField(default=True, editable=False, help_text="use_ssl is always True; plaintext SMTP is not supported")
    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"{self.clinic_name} ({self.from_address})"


class EmailSendLog(models.Model):
    STATUS_CHOICES = (
        ('SUCCESS', 'Success'),
        ('FAILED', 'Failed'),
    )
    client_id = models.UUIDField(help_text="External practice/DPC ID")
    patient_reference_id = models.CharField(max_length=255)
    reminder_type = models.CharField(max_length=100)
    interval_day = models.IntegerField(null=True, blank=True, help_text="The interval day of this reminder")
    target_event_date = models.DateField(help_text="The date of the actual event (e.g. appointment date) this email is reminding about")
    sent_at = models.DateTimeField(auto_now_add=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES)

    class Meta:
        indexes = [
            models.Index(fields=['client_id', 'patient_reference_id', 'reminder_type', 'target_event_date', 'interval_day'])
        ]
        constraints = [
            models.UniqueConstraint(
                fields=['client_id', 'patient_reference_id', 'reminder_type', 'target_event_date', 'interval_day'],
                condition=models.Q(status='SUCCESS'),
                name='unique_success_send_log'
            )
        ]

    def __str__(self):
        return f"{self.patient_reference_id} - {self.reminder_type} ({self.status})"


class LeadSequence(models.Model):
    """Stores the strictly increasing counter for Lead Reference IDs (e.g. L001, L002...).
    Never decrements upon deletion to ensure monotonic, non-reusable IDs."""
    last_number = models.PositiveIntegerField(default=0)

    @classmethod
    def get_next_ref_id(cls):
        from django.db import transaction
        with transaction.atomic():
            seq, _ = cls.objects.select_for_update().get_or_create(id=1)
            # Find the true highest existing number across DB and seq to initialize safely
            if seq.last_number == 0:
                max_in_db = 0
                for l in Lead.objects.all():
                    if l.lead_ref_id and l.lead_ref_id.startswith('L') and l.lead_ref_id[1:].isdigit():
                        try:
                            max_in_db = max(max_in_db, int(l.lead_ref_id[1:]))
                        except ValueError:
                            pass
                    elif l.id:
                        max_in_db = max(max_in_db, l.id)
                seq.last_number = max_in_db
            seq.last_number += 1
            seq.save(update_fields=['last_number'])
            return f"L{seq.last_number:03d}"


class Lead(models.Model):
    lead_ref_id = models.CharField(max_length=100, blank=True, null=True, help_text="Lead ID from CSV")
    source_tab = models.CharField(max_length=100, blank=True, null=True, help_text="e.g. Community, Employer")
    first_name = models.CharField(max_length=100)
    last_name = models.CharField(max_length=100, blank=True, null=True)
    sex = models.CharField(max_length=50, blank=True, null=True)
    city = models.CharField(max_length=100, blank=True, null=True)
    phone = models.CharField(max_length=50, blank=True, null=True)
    email = models.EmailField(blank=True, null=True)
    how_they_found_us = models.CharField(max_length=255, blank=True, null=True)
    initial_contact_date = models.DateField(blank=True, null=True)
    nurture_status = models.CharField(
        max_length=50,
        default='W1-Day1',
        choices=[
            ('W1-Day1', 'Day 1: Welcome'),
            ('W1-Day3', 'Day 3: Time & Money'),
            ('W1-Day7', 'Day 7: Ready to Enroll'),
            ('W1-Day14', 'Day 14: Last Note'),
            ('SIGNED_UP', 'Signed Up'),
            ('OPTED_OUT', 'Opted Out'),
            ('NON_RESPONSIVE', 'Non Responsive'),
        ]
    )
    date_added = models.DateField(blank=True, null=True)
    last_email_sent_at = models.DateTimeField(blank=True, null=True)
    inquiry_type = models.CharField(max_length=100, blank=True, null=True)
    successful_contact = models.BooleanField(default=False)
    sm_team_member = models.CharField(max_length=100, blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    activities_json = models.JSONField(default=list, blank=True, help_text="Timeline activities list")
    extra_data = models.JSONField(default=dict, blank=True, help_text="Stores unmapped extra columns from spreadsheets")

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'email_outreach_lead'
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.lead_ref_id or str(self.lead_ref_id).strip().isdigit():
            if self.lead_ref_id and str(self.lead_ref_id).strip().isdigit():
                ref_num = int(self.lead_ref_id)
                self.lead_ref_id = f"L{ref_num:03d}"
            else:
                self.lead_ref_id = LeadSequence.get_next_ref_id()
        super().save(*args, **kwargs)

    def __str__(self):
        full_name = f"{self.first_name} {self.last_name or ''}".strip()
        return f"{full_name} ({self.email or 'no email'}) - {self.nurture_status}"


US_TIMEZONE_CHOICES = [
    ('America/New_York', 'Eastern (New York, Virginia)'),
    ('America/Chicago', 'Central (Chicago)'),
    ('America/Denver', 'Mountain (Denver)'),
    ('America/Phoenix', 'Mountain, no DST (Phoenix)'),
    ('America/Los_Angeles', 'Pacific (Los Angeles)'),
    ('America/Anchorage', 'Alaska (Anchorage)'),
    ('Pacific/Honolulu', 'Hawaii (Honolulu)'),
]


class AutomationSchedule(models.Model):
    """Controls when a scheduled background job runs each day. One row per job_key
    (e.g. 'drip_email', 'metrics_snapshot') — all scheduled jobs share this same
    daily-time + timezone + atomic-claim mechanism."""
    job_key = models.CharField(max_length=64, unique=True, default='drip_email', help_text="Which background job this schedule controls")
    run_at_time = models.TimeField(default=datetime.time(9, 0), help_text="Time of day, in time_zone, the job runs")
    time_zone = models.CharField(max_length=64, default='America/New_York', choices=US_TIMEZONE_CHOICES, help_text="IANA timezone run_at_time is interpreted in")
    last_run_at = models.DateTimeField(null=True, blank=True, help_text="When the job last actually ran (used to avoid re-running the same day's slot)")

    @classmethod
    def get_solo(cls, job_key='drip_email', defaults=None):
        obj, _ = cls.objects.get_or_create(job_key=job_key, defaults=defaults or {})
        return obj

    def __str__(self):
        return f"{self.job_key} schedule (daily at {self.run_at_time} {self.time_zone})"


class LeadMetricsSnapshot(models.Model):
    """One row per calendar day (in the metrics job's timezone) capturing lead
    counts, so KPI cards can show real day-over-day trends instead of a
    same-instant percentage-of-total."""
    snapshot_date = models.DateField(unique=True)
    total_leads = models.PositiveIntegerField(default=0)
    community_leads = models.PositiveIntegerField(default=0)
    employer_leads = models.PositiveIntegerField(default=0)
    signed_up_leads = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-snapshot_date']

    def __str__(self):
        return f"Snapshot {self.snapshot_date}: {self.total_leads} leads"
