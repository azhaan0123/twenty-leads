import datetime
import logging
from zoneinfo import ZoneInfo

from django.db import transaction
from django.utils import timezone

from email_outreach.models import AutomationSchedule, Lead, LeadMetricsSnapshot
from email_outreach.services.drip import claim_schedule_slot

logger = logging.getLogger(__name__)

METRICS_JOB_KEY = 'metrics_snapshot'
METRICS_DEFAULT_TIME = datetime.time(0, 0)
METRICS_DEFAULT_TZ = 'America/New_York'  # Virginia — where the practice is located


def compute_lead_counts():
    return {
        'total_leads': Lead.objects.count(),
        'community_leads': Lead.objects.filter(source_tab='community').count(),
        'employer_leads': Lead.objects.filter(source_tab='employer').count(),
        'signed_up_leads': Lead.objects.filter(nurture_status='SIGNED_UP').count(),
    }


def take_snapshot(for_date=None):
    """Computes current lead counts and stores/overwrites the snapshot for for_date
    (default: today's calendar date in the metrics job's timezone)."""
    if for_date is None:
        tz = ZoneInfo(METRICS_DEFAULT_TZ)
        for_date = timezone.now().astimezone(tz).date()
    counts = compute_lead_counts()
    snapshot, _ = LeadMetricsSnapshot.objects.update_or_create(
        snapshot_date=for_date,
        defaults=counts,
    )
    return snapshot


def try_claim_metrics_run():
    """Claims the metrics-snapshot job's slot for today, if due (defaults to
    00:00 America/New_York the first time this schedule row is created)."""
    now = timezone.now()
    with transaction.atomic():
        schedule = AutomationSchedule.objects.select_for_update().filter(job_key=METRICS_JOB_KEY).first()
        if schedule is None:
            schedule = AutomationSchedule.objects.create(
                job_key=METRICS_JOB_KEY,
                run_at_time=METRICS_DEFAULT_TIME,
                time_zone=METRICS_DEFAULT_TZ,
            )
        return claim_schedule_slot(schedule, now)


def take_snapshot_if_scheduled():
    """Entry point for the background loop: only takes a snapshot once today's
    scheduled time has arrived."""
    if try_claim_metrics_run():
        snapshot = take_snapshot()
        logger.info("Nightly metrics snapshot taken for %s", snapshot.snapshot_date)
        return snapshot
    return None


def get_kpi_metrics():
    """Live current lead counts, plus % change vs. the most recent snapshot taken
    before today — the KPI cards' data source."""
    live = compute_lead_counts()
    tz = ZoneInfo(METRICS_DEFAULT_TZ)
    today_local = timezone.now().astimezone(tz).date()
    prior = LeadMetricsSnapshot.objects.filter(snapshot_date__lt=today_local).order_by('-snapshot_date').first()

    result = {'as_of': today_local.isoformat(), 'has_baseline': prior is not None}
    for key in ('total_leads', 'community_leads', 'employer_leads', 'signed_up_leads'):
        count = live[key]
        entry = {'count': count}
        if prior is not None:
            prev = getattr(prior, key)
            if prev > 0:
                entry['change_pct'] = round((count - prev) / prev * 100, 1)
            else:
                entry['change_pct'] = None if count > 0 else 0.0
            change = entry['change_pct'] or 0
            entry['trend'] = 'up' if change > 0 else ('down' if change < 0 else 'flat')
        else:
            entry['change_pct'] = None
            entry['trend'] = 'new'
        result[key] = entry
    return result
