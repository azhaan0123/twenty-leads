"""
Tests for the nightly KPI metrics snapshot feature:
  - email_outreach.services.metrics (compute_lead_counts, take_snapshot,
    try_claim_metrics_run, get_kpi_metrics)
  - the KPIMetricsView API (GET /internal/metrics/kpis/)
"""
import datetime
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from email_outreach.models import AutomationSchedule, Lead, LeadMetricsSnapshot
from email_outreach.services import metrics

INTERNAL_HEADER = {"HTTP_X_INTERNAL_TOKEN": "dev-internal-token"}
BQ_PATCH = patch("email_outreach.services.bigquery.BigQueryCRMService.sync_lead", return_value=(True, "ok"))


def make_lead(**kwargs):
    defaults = {"first_name": "Test", "last_name": "Lead", "email": "test@example.com", "nurture_status": "W1-Day1"}
    defaults.update(kwargs)
    with BQ_PATCH:
        return Lead.objects.create(**defaults)


class ComputeLeadCountsTest(TestCase):
    def test_counts_reflect_current_data(self):
        make_lead(source_tab="community", nurture_status="W1-Day1")
        make_lead(source_tab="community", nurture_status="SIGNED_UP")
        make_lead(source_tab="employer", nurture_status="W1-Day3")

        counts = metrics.compute_lead_counts()

        self.assertEqual(counts["total_leads"], 3)
        self.assertEqual(counts["community_leads"], 2)
        self.assertEqual(counts["employer_leads"], 1)
        self.assertEqual(counts["signed_up_leads"], 1)


class TakeSnapshotTest(TestCase):
    def test_stores_todays_counts(self):
        make_lead(source_tab="community")
        snapshot = metrics.take_snapshot()
        self.assertEqual(snapshot.total_leads, 1)
        self.assertEqual(LeadMetricsSnapshot.objects.count(), 1)

    def test_is_idempotent_per_day_not_duplicated(self):
        make_lead(source_tab="community")
        metrics.take_snapshot()
        make_lead(source_tab="employer")
        metrics.take_snapshot()  # same calendar day — should update, not add a row
        self.assertEqual(LeadMetricsSnapshot.objects.count(), 1)
        self.assertEqual(LeadMetricsSnapshot.objects.first().total_leads, 2)


class GetKPIMetricsTest(TestCase):
    def test_no_baseline_reports_new_trend(self):
        make_lead(source_tab="community")
        result = metrics.get_kpi_metrics()
        self.assertFalse(result["has_baseline"])
        self.assertEqual(result["total_leads"]["count"], 1)
        self.assertEqual(result["total_leads"]["trend"], "new")
        self.assertIsNone(result["total_leads"]["change_pct"])

    def test_computes_change_pct_against_prior_snapshot(self):
        yesterday = timezone.now().date() - datetime.timedelta(days=1)
        LeadMetricsSnapshot.objects.create(
            snapshot_date=yesterday, total_leads=2, community_leads=2, employer_leads=0, signed_up_leads=0
        )
        make_lead(source_tab="community")
        make_lead(source_tab="community")
        make_lead(source_tab="community")
        make_lead(source_tab="community")  # 4 total now vs 2 yesterday -> +100%

        result = metrics.get_kpi_metrics()
        self.assertTrue(result["has_baseline"])
        self.assertEqual(result["total_leads"]["count"], 4)
        self.assertEqual(result["total_leads"]["change_pct"], 100.0)
        self.assertEqual(result["total_leads"]["trend"], "up")

    def test_zero_to_positive_reports_none_change_pct(self):
        yesterday = timezone.now().date() - datetime.timedelta(days=1)
        LeadMetricsSnapshot.objects.create(
            snapshot_date=yesterday, total_leads=0, community_leads=0, employer_leads=0, signed_up_leads=0
        )
        make_lead(source_tab="community")
        result = metrics.get_kpi_metrics()
        self.assertIsNone(result["total_leads"]["change_pct"])


class TryClaimMetricsRunTest(TestCase):
    def test_independent_of_drip_job_schedule(self):
        # Claiming the metrics job must not consume/affect the drip job's slot,
        # and vice versa — proves job_key correctly isolates the two schedules.
        past_time = (timezone.now() - datetime.timedelta(minutes=1)).time()
        AutomationSchedule.objects.create(job_key='drip_email', run_at_time=past_time, time_zone='UTC')

        from email_outreach.services import drip
        self.assertTrue(drip.try_claim_run())  # claims drip_email
        self.assertTrue(metrics.try_claim_metrics_run())  # metrics_snapshot still unclaimed, defaults to due
        self.assertFalse(metrics.try_claim_metrics_run())  # already claimed today
        self.assertFalse(drip.try_claim_run())  # drip's own claim untouched by metrics claim

    def test_creates_default_schedule_at_midnight_eastern(self):
        metrics.try_claim_metrics_run()
        schedule = AutomationSchedule.objects.get(job_key='metrics_snapshot')
        self.assertEqual(schedule.time_zone, 'America/New_York')
        self.assertEqual(schedule.run_at_time, datetime.time(0, 0))


class KPIMetricsViewTest(TestCase):
    def setUp(self):
        self.client_api = APIClient()

    def test_requires_internal_auth(self):
        resp = self.client_api.get("/internal/metrics/kpis/")
        self.assertEqual(resp.status_code, 403)

    def test_returns_live_counts(self):
        make_lead(source_tab="employer")
        resp = self.client_api.get("/internal/metrics/kpis/", **INTERNAL_HEADER)
        self.assertEqual(resp.status_code, 200)
        self.assertEqual(resp.data["employer_leads"]["count"], 1)
        self.assertEqual(resp.data["total_leads"]["trend"], "new")
